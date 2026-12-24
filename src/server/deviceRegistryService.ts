/**
 * GovShield AI — Cross-Platform Client Device & Session Registry (Phase 4 & Phase 5)
 *
 * Tracks approved Web, PWA, Windows, macOS, Linux, Android, iOS, and Tablet clients
 * bound to authenticated user accounts and agency tenants, enforcing version policy
 * visibility and remote device/session revocation.
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  DomainStateRepository,
  WriteThroughPersistenceAdapter,
} from './db/repositories/index.ts';

export type ClientPlatformType =
  | 'WEB'
  | 'PWA'
  | 'WINDOWS'
  | 'MACOS'
  | 'LINUX'
  | 'ANDROID'
  | 'IOS'
  | 'TABLET';

export const VALID_CLIENT_PLATFORMS: readonly ClientPlatformType[] = [
  'WEB',
  'PWA',
  'WINDOWS',
  'MACOS',
  'LINUX',
  'ANDROID',
  'IOS',
  'TABLET',
] as const;

export interface RegisteredDeviceRecord {
  id: string;
  uid: string;
  tenantId: string;
  deviceName: string;
  platform: ClientPlatformType;
  osVersion: string;
  appVersion: string;
  oidcClientId: string;
  trustStatus: 'ACTIVE' | 'REVOKED';
  registeredAtIso: string;
  lastSeenAtIso: string;
  revokedAtIso?: string;
  revokedByUid?: string;
  revokeReason?: string;
}

interface DeviceRegistryState {
  version: number;
  devices: RegisteredDeviceRecord[];
}

export class DeviceRegistryService {
  private readonly storePath: string;
  private readonly persistence: WriteThroughPersistenceAdapter<DeviceRegistryState>;
  private state: DeviceRegistryState;

  constructor(
    baseDir?: string,
    opts?: {
      repository?: DomainStateRepository;
      isLocalFallbackAllowed?: () => boolean;
    },
  ) {
    const resolvedDir =
      baseDir ||
      process.env.GOVSHIELD_DATA_DIR?.trim() ||
      path.resolve(process.cwd(), '.govshield-data');
    fs.mkdirSync(resolvedDir, { recursive: true });
    this.storePath = path.join(resolvedDir, 'device-registry.json');
    this.persistence = new WriteThroughPersistenceAdapter<DeviceRegistryState>({
      domainName: 'device_registry',
      tenantKey: 'platform_global',
      localFilePath: this.storePath,
      repository: opts?.repository,
      isLocalFallbackAllowed: opts?.isLocalFallbackAllowed,
    });
    this.state = this.loadState();
  }

  private loadState(): DeviceRegistryState {
    try {
      if (fs.existsSync(this.storePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.storePath, 'utf8')) as Partial<DeviceRegistryState>;
        return {
          version: 1,
          devices: Array.isArray(parsed.devices) ? parsed.devices : [],
        };
      }
    } catch {
      // Initialize fresh store on corrupted file
    }
    const clean: DeviceRegistryState = { version: 1, devices: [] };
    this.persistence.seedLocalIfAllowed(clean);
    return clean;
  }

  private persistState(
    next: DeviceRegistryState = this.state,
    updatedByUid = 'device-registry-service',
  ): void {
    this.persistence.persist(next, updatedByUid);
  }

  public async hydrateFromPostgres(): Promise<boolean> {
    const remote = await this.persistence.hydrateFromPostgres();
    if (!remote) return false;
    this.state = {
      version: 1,
      devices: Array.isArray(remote.devices) ? remote.devices : [],
    };
    return true;
  }

  public async flushPostgresWrites(): Promise<void> {
    await this.persistence.flushPendingWrites();
  }

  public getPersistenceStats() {
    return this.persistence.getStats();
  }

  public registerDevice(params: {
    uid: string;
    tenantId: string;
    deviceName: string;
    platform: ClientPlatformType;
    osVersion: string;
    appVersion: string;
    oidcClientId?: string;
  }): RegisteredDeviceRecord {
    const platform = params.platform.toUpperCase() as ClientPlatformType;
    if (!VALID_CLIENT_PLATFORMS.includes(platform)) {
      throw new Error(`Unsupported client platform '${params.platform}'.`);
    }
    const deviceName = params.deviceName.trim().slice(0, 120);
    if (deviceName.length < 2) {
      throw new Error('Device name must be at least 2 characters.');
    }
    const tenantId = params.tenantId.trim();
    if (!tenantId) {
      throw new Error('tenantId is required for device registration.');
    }

    const defaultClientId =
      platform === 'WINDOWS' || platform === 'MACOS' || platform === 'LINUX'
        ? 'govshield-desktop'
        : platform === 'ANDROID'
          ? 'govshield-android'
          : platform === 'IOS' || platform === 'TABLET'
            ? 'govshield-ios'
            : 'govshield-console';

    const nowIso = new Date().toISOString();
    const existing = this.state.devices.find(
      (d) =>
        d.uid === params.uid &&
        d.tenantId === tenantId &&
        d.deviceName.toLowerCase() === deviceName.toLowerCase() &&
        d.platform === platform &&
        d.trustStatus === 'ACTIVE',
    );
    if (existing) {
      existing.osVersion = params.osVersion.trim().slice(0, 80) || existing.osVersion;
      existing.appVersion = params.appVersion.trim().slice(0, 40) || existing.appVersion;
      existing.lastSeenAtIso = nowIso;
      this.persistState();
      return existing;
    }

    const record: RegisteredDeviceRecord = {
      id: `dev-${crypto.randomUUID().slice(0, 12)}`,
      uid: params.uid,
      tenantId,
      deviceName,
      platform,
      osVersion: params.osVersion.trim().slice(0, 80) || 'Unknown OS',
      appVersion: params.appVersion.trim().slice(0, 40) || '2.0.0',
      oidcClientId: params.oidcClientId?.trim() || defaultClientId,
      trustStatus: 'ACTIVE',
      registeredAtIso: nowIso,
      lastSeenAtIso: nowIso,
    };
    this.state.devices.unshift(record);
    if (this.state.devices.length > 5000) {
      this.state.devices = this.state.devices.slice(0, 4000);
    }
    this.persistState();
    return record;
  }

  public listDevices(params: {
    tenantId?: string;
    uid?: string;
    isPlatformAdmin: boolean;
  }): RegisteredDeviceRecord[] {
    return this.state.devices.filter((d) => {
      if (!params.isPlatformAdmin && params.tenantId && d.tenantId !== params.tenantId) {
        return false;
      }
      if (params.uid && d.uid !== params.uid) {
        return false;
      }
      return true;
    });
  }

  public revokeDevice(params: {
    deviceId: string;
    actorUid: string;
    actorTenantId: string;
    actorTenantRoles?: Record<string, string[]>;
    isPlatformAdmin: boolean;
    isTenantAdmin: boolean;
    reason: string;
  }): RegisteredDeviceRecord {
    const device = this.state.devices.find((d) => d.id === params.deviceId);
    if (!device) {
      throw new Error(`Device '${params.deviceId}' not found.`);
    }
    const isOwner = device.uid === params.actorUid;
    const isSameTenantAdmin = params.actorTenantRoles
      ? (params.actorTenantRoles[device.tenantId] ?? []).includes('ORG_ADMIN')
      : params.isTenantAdmin && device.tenantId === params.actorTenantId;
    if (!params.isPlatformAdmin && !isOwner && !isSameTenantAdmin) {
      throw new Error('Access denied: cannot revoke a device belonging to another operator or agency.');
    }
    const reason = params.reason.trim();
    if (reason.length < 5) {
      throw new Error('Revocation reason must be at least 5 characters.');
    }
    device.trustStatus = 'REVOKED';
    device.revokedAtIso = new Date().toISOString();
    device.revokedByUid = params.actorUid;
    device.revokeReason = reason;
    this.persistState();
    return device;
  }
}

export const deviceRegistryService = new DeviceRegistryService();
