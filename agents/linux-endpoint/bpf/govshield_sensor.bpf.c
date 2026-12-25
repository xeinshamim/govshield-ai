// SPDX-License-Identifier: Dual BSD/GPL
// GovShield AI Technologies — Linux-First Sovereign Endpoint Telemetry Sensor (eBPF)
// Read-only tracepoint probes writing compact telemetry structs to a BPF_MAP_TYPE_RINGBUF.
// Requires Linux 5.8+ kernel with CONFIG_DEBUG_INFO_BTF=y and CAP_BPF / CAP_PERFMON.

#include <linux/bpf.h>
#include <linux/fcntl.h>
#include <linux/types.h>
#include <stddef.h>
#include <bpf/bpf_helpers.h>

#ifndef O_WRONLY
#define O_WRONLY 00000001
#endif
#ifndef O_RDWR
#define O_RDWR   00000002
#endif
#ifndef O_CREAT
#define O_CREAT  00000100
#endif
#ifndef O_TRUNC
#define O_TRUNC  00001000
#endif

#define GOVSHIELD_EVENT_EXECVE       1
#define GOVSHIELD_EVENT_CONNECT      2
#define GOVSHIELD_EVENT_UNLINKAT     3
#define GOVSHIELD_EVENT_OPENAT_WRITE 4

#define GOVSHIELD_COMM_LEN 16
#define GOVSHIELD_PATH_LEN 128
#define GOVSHIELD_ARGV_LEN 128

/* Exact 312-byte aligned structure (no implicit padding) matching Go BinaryRecordSize = 312 */
struct govshield_ebpf_event {
    __u64 timestamp_ns;
    __u32 pid;            /* Userspace process ID (kernel TGID, upper 32 bits) */
    __u32 tgid;           /* Kernel thread ID (TID, lower 32 bits) */
    __u32 uid;
    __u32 event_kind;
    __u16 dst_port;
    __u16 addr_family;
    __u32 syscall_flags;
    __u32 dst_ipv4;       /* Network-byte-order IPv4 address for AF_INET connect */
    __u32 reserved;
    char  comm[GOVSHIELD_COMM_LEN];
    char  path[GOVSHIELD_PATH_LEN];
    char  argv[GOVSHIELD_ARGV_LEN];
};

struct {
    __uint(type, BPF_MAP_TYPE_RINGBUF);
    __uint(max_entries, 1 << 20); /* 1 MiB bounded kernel ring buffer */
} govshield_events SEC(".maps");

struct trace_event_raw_sys_enter_compat {
    __u16 common_type;
    __u8  common_flags;
    __u8  common_preempt_count;
    __s32 common_pid;
    __s32 id;
    __u64 args[6];
};

static __always_inline void populate_common(struct govshield_ebpf_event *ev, __u32 kind, __u32 flags) {
    __u64 pid_tgid = bpf_get_current_pid_tgid();
    __u64 uid_gid = bpf_get_current_uid_gid();
    ev->timestamp_ns = bpf_ktime_get_ns();
    /* Fix MED-05: upper 32 bits of bpf_get_current_pid_tgid() is TGID (userspace PID) */
    ev->pid = (__u32)(pid_tgid >> 32);
    ev->tgid = (__u32)(pid_tgid & 0xFFFFFFFF);
    ev->uid = (__u32)(uid_gid & 0xFFFFFFFF);
    ev->event_kind = kind;
    ev->dst_port = 0;
    ev->addr_family = 0;
    ev->syscall_flags = flags;
    ev->dst_ipv4 = 0;
    ev->reserved = 0;
    ev->path[0] = '\0';
    ev->argv[0] = '\0';
    bpf_get_current_comm(&ev->comm, sizeof(ev->comm));
}

SEC("tracepoint/syscalls/sys_enter_execve")
int trace_execve_enter(struct trace_event_raw_sys_enter_compat *ctx) {
    struct govshield_ebpf_event *ev = bpf_ringbuf_reserve(&govshield_events, sizeof(*ev), 0);
    if (!ev) {
        return 0;
    }

    populate_common(ev, GOVSHIELD_EVENT_EXECVE, 0);
    const char *filename_ptr = (const char *)ctx->args[0];
    if (filename_ptr) {
        bpf_probe_read_user_str(&ev->path, sizeof(ev->path), filename_ptr);
    }

    /* Capture argv[1] (primary command argument) safely from userspace argv pointer array */
    const char *const *argv_ptr = (const char *const *)ctx->args[1];
    if (argv_ptr) {
        const char *arg1 = NULL;
        if (bpf_probe_read_user(&arg1, sizeof(arg1), &argv_ptr[1]) == 0 && arg1 != NULL) {
            bpf_probe_read_user_str(&ev->argv, sizeof(ev->argv), arg1);
        }
    }

    bpf_ringbuf_submit(ev, 0);
    return 0;
}

SEC("tracepoint/syscalls/sys_enter_connect")
int trace_connect_enter(struct trace_event_raw_sys_enter_compat *ctx) {
    struct govshield_ebpf_event *ev = bpf_ringbuf_reserve(&govshield_events, sizeof(*ev), 0);
    if (!ev) {
        return 0;
    }

    populate_common(ev, GOVSHIELD_EVENT_CONNECT, 0);

    /* Read sa_family, big-endian sin_port/sin6_port, and IPv4 sin_addr safely from sockaddr */
    const __u8 *sa = (const __u8 *)ctx->args[1];
    if (sa) {
        __u16 family = 0;
        __u16 raw_port = 0;
        bpf_probe_read_user(&family, sizeof(family), sa);
        ev->addr_family = family;
        if (family == 2) { /* AF_INET */
            bpf_probe_read_user(&raw_port, sizeof(raw_port), sa + 2);
            ev->dst_port = __builtin_bswap16(raw_port);
            bpf_probe_read_user(&ev->dst_ipv4, sizeof(ev->dst_ipv4), sa + 4);
        } else if (family == 10) { /* AF_INET6 */
            bpf_probe_read_user(&raw_port, sizeof(raw_port), sa + 2);
            ev->dst_port = __builtin_bswap16(raw_port);
        }
    }

    bpf_ringbuf_submit(ev, 0);
    return 0;
}

SEC("tracepoint/syscalls/sys_enter_unlinkat")
int trace_unlinkat_enter(struct trace_event_raw_sys_enter_compat *ctx) {
    struct govshield_ebpf_event *ev = bpf_ringbuf_reserve(&govshield_events, sizeof(*ev), 0);
    if (!ev) {
        return 0;
    }

    populate_common(ev, GOVSHIELD_EVENT_UNLINKAT, (__u32)ctx->args[2]);
    const char *pathname_ptr = (const char *)ctx->args[1];
    if (pathname_ptr) {
        bpf_probe_read_user_str(&ev->path, sizeof(ev->path), pathname_ptr);
    }

    bpf_ringbuf_submit(ev, 0);
    return 0;
}

SEC("tracepoint/syscalls/sys_enter_openat")
int trace_openat_enter(struct trace_event_raw_sys_enter_compat *ctx) {
    __u32 flags = (__u32)ctx->args[2];
    /* Filter out pure read-only opens to minimize ring buffer pressure */
    if ((flags & (O_WRONLY | O_RDWR | O_CREAT | O_TRUNC)) == 0) {
        return 0;
    }

    struct govshield_ebpf_event *ev = bpf_ringbuf_reserve(&govshield_events, sizeof(*ev), 0);
    if (!ev) {
        return 0;
    }

    populate_common(ev, GOVSHIELD_EVENT_OPENAT_WRITE, flags);
    const char *pathname_ptr = (const char *)ctx->args[1];
    if (pathname_ptr) {
        bpf_probe_read_user_str(&ev->path, sizeof(ev->path), pathname_ptr);
    }

    bpf_ringbuf_submit(ev, 0);
    return 0;
}

char LICENSE[] SEC("license") = "Dual BSD/GPL";
