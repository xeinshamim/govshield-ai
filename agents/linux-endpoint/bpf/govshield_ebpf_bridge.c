// SPDX-License-Identifier: Dual BSD/GPL
// GovShield AI Technologies — Userspace libbpf CO-RE Loader & RingBuffer NDJSON Bridge
// Opens govshield_sensor.bpf.o, attaches tracepoint programs, and streams sanitized NDJSON
// telemetry events to stdout for consumption by the zero-dependency Go endpoint agent.

#include <arpa/inet.h>
#include <errno.h>
#include <signal.h>
#include <stdarg.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <bpf/bpf.h>
#include <bpf/libbpf.h>

#define GOVSHIELD_EVENT_EXECVE       1
#define GOVSHIELD_EVENT_CONNECT      2
#define GOVSHIELD_EVENT_UNLINKAT     3
#define GOVSHIELD_EVENT_OPENAT_WRITE 4

#define GOVSHIELD_COMM_LEN 16
#define GOVSHIELD_PATH_LEN 128
#define GOVSHIELD_ARGV_LEN 128

struct govshield_ebpf_event {
    uint64_t timestamp_ns;
    uint32_t pid;
    uint32_t tgid;
    uint32_t uid;
    uint32_t event_kind;
    uint16_t dst_port;
    uint16_t addr_family;
    uint32_t syscall_flags;
    uint32_t dst_ipv4;
    uint32_t reserved;
    char     comm[GOVSHIELD_COMM_LEN];
    char     path[GOVSHIELD_PATH_LEN];
    char     argv[GOVSHIELD_ARGV_LEN];
};

static volatile sig_atomic_t exiting = 0;

static void handle_signal(int sig) {
    (void)sig;
    exiting = 1;
}

static int libbpf_silence_cb(enum libbpf_print_level level, const char *fmt, va_list args) {
    if (level == LIBBPF_DEBUG) {
        return 0;
    }
    return vfprintf(stderr, fmt, args);
}

static void print_json_escaped(const char *s, size_t max_len) {
    putchar('"');
    for (size_t i = 0; i < max_len && s[i] != '\0'; i++) {
        unsigned char c = (unsigned char)s[i];
        if (c == '"' || c == '\\') {
            putchar('\\');
            putchar(c);
        } else if (c == '\n') {
            fputs("\\n", stdout);
        } else if (c == '\r') {
            fputs("\\r", stdout);
        } else if (c == '\t') {
            fputs("\\t", stdout);
        } else if (c < 0x20 || c == 0x7f) {
            printf("\\u%04x", c);
        } else {
            putchar(c);
        }
    }
    putchar('"');
}

static const char *event_kind_str(uint32_t kind) {
    switch (kind) {
    case GOVSHIELD_EVENT_EXECVE:
        return "process_exec";
    case GOVSHIELD_EVENT_CONNECT:
        return "network_connect";
    case GOVSHIELD_EVENT_UNLINKAT:
        return "file_unlink";
    case GOVSHIELD_EVENT_OPENAT_WRITE:
        return "file_write_open";
    default:
        return "unknown";
    }
}

static int handle_event(void *ctx, void *data, size_t data_sz) {
    (void)ctx;
    if (data_sz < sizeof(struct govshield_ebpf_event)) {
        return 0;
    }
    const struct govshield_ebpf_event *ev = (const struct govshield_ebpf_event *)data;
    char ip_buf[INET_ADDRSTRLEN] = "";
    if (ev->addr_family == AF_INET && ev->dst_ipv4 != 0) {
        struct in_addr in;
        in.s_addr = ev->dst_ipv4;
        inet_ntop(AF_INET, &in, ip_buf, sizeof(ip_buf));
    }

    printf("{\"timestamp_ns\":%llu,\"pid\":%u,\"tgid\":%u,\"uid\":%u,\"kind\":\"%s\",\"dst_port\":%u,\"addr_family\":%u,\"flags\":%u,\"dst_ipv4\":\"%s\",\"comm\":",
           (unsigned long long)ev->timestamp_ns,
           ev->pid,
           ev->tgid,
           ev->uid,
           event_kind_str(ev->event_kind),
           ev->dst_port,
           ev->addr_family,
           ev->syscall_flags,
           ip_buf);
    print_json_escaped(ev->comm, sizeof(ev->comm));
    fputs(",\"path\":", stdout);
    print_json_escaped(ev->path, sizeof(ev->path));
    fputs(",\"argv\":", stdout);
    print_json_escaped(ev->argv, sizeof(ev->argv));
    fputs("}\n", stdout);
    fflush(stdout);
    return 0;
}

int main(int argc, char **argv) {
    const char *obj_path = argc > 1 ? argv[1] : getenv("GOVSHIELD_EBPF_OBJECT");
    if (!obj_path || obj_path[0] == '\0') {
        obj_path = "/app/govshield_sensor.bpf.o";
    }

    libbpf_set_print(libbpf_silence_cb);
    signal(SIGINT, handle_signal);
    signal(SIGTERM, handle_signal);

    struct bpf_object *obj = bpf_object__open_file(obj_path, NULL);
    if (!obj) {
        fprintf(stderr, "govshield-ebpf-bridge: failed to open %s: %s\n", obj_path, strerror(errno));
        return 2;
    }

    if (bpf_object__load(obj) != 0) {
        fprintf(stderr, "govshield-ebpf-bridge: bpf_object__load failed (check CAP_BPF/BTF)\n");
        bpf_object__close(obj);
        return 3;
    }

    struct bpf_link *links[16] = {0};
    size_t link_count = 0;
    struct bpf_program *prog = NULL;

    bpf_object__for_each_program(prog, obj) {
        if (link_count >= 16) {
            break;
        }
        struct bpf_link *link = bpf_program__attach(prog);
        if (!link) {
            fprintf(stderr, "govshield-ebpf-bridge: failed to attach program %s\n", bpf_program__name(prog));
            for (size_t i = 0; i < link_count; i++) {
                bpf_link__destroy(links[i]);
            }
            bpf_object__close(obj);
            return 4;
        }
        links[link_count++] = link;
    }

    int map_fd = bpf_object__find_map_fd_by_name(obj, "govshield_events");
    if (map_fd < 0) {
        fprintf(stderr, "govshield-ebpf-bridge: govshield_events ringbuf map not found\n");
        for (size_t i = 0; i < link_count; i++) {
            bpf_link__destroy(links[i]);
        }
        bpf_object__close(obj);
        return 5;
    }

    struct ring_buffer *rb = ring_buffer__new(map_fd, handle_event, NULL, NULL);
    if (!rb) {
        fprintf(stderr, "govshield-ebpf-bridge: failed to create ring_buffer consumer\n");
        for (size_t i = 0; i < link_count; i++) {
            bpf_link__destroy(links[i]);
        }
        bpf_object__close(obj);
        return 6;
    }

    fprintf(stderr, "govshield-ebpf-bridge: attached %zu tracepoint(s) from %s\n", link_count, obj_path);

    while (!exiting) {
        int err = ring_buffer__poll(rb, 250);
        if (err == -EINTR) {
            break;
        }
        if (err < 0) {
            fprintf(stderr, "govshield-ebpf-bridge: ring_buffer__poll error %d\n", err);
            break;
        }
    }

    ring_buffer__free(rb);
    for (size_t i = 0; i < link_count; i++) {
        bpf_link__destroy(links[i]);
    }
    bpf_object__close(obj);
    return 0;
}
