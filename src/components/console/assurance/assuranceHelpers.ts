import type {
  AssuranceControlClient,
  AssuranceEvidenceClient,
  AssuranceFramework,
  ExportPackFormat,
  VaptFindingStatus,
  VaptSeverity,
} from '../../../lib/assuranceClient';

export type AssuranceWorkspaceTab = 'controls' | 'evidence' | 'vapt' | 'assessors' | 'exports';

export const ASSURANCE_FRAMEWORKS: { id: AssuranceFramework; labelEn: string; labelBn: string }[] = [
  { id: 'ISO27001_2022', labelEn: 'ISO/IEC 27001:2022', labelBn: 'ISO/IEC 27001:2022' },
  { id: 'SOC2_TYPE_II', labelEn: 'SOC 2 Type II', labelBn: 'SOC 2 Type II' },
  { id: 'VAPT', labelEn: 'Independent VAPT', labelBn: 'স্বাধীন VAPT' },
];

export const ASSURANCE_EXPORT_FORMATS: { id: ExportPackFormat; label: string }[] = [
  { id: 'pdf', label: 'PDF' },
  { id: 'zip', label: 'ZIP' },
  { id: 'json', label: 'JSON' },
  { id: 'csv', label: 'CSV' },
];

export function controlTone(status: AssuranceControlClient['status']): 'nominal' | 'warning' | 'critical' | 'neutral' {
  switch (status) {
    case 'EVIDENCE_READY':
      return 'nominal';
    case 'IN_PROGRESS':
      return 'warning';
    case 'EXCEPTION_LOGGED':
      return 'critical';
    default:
      return 'neutral';
  }
}

export function reviewTone(status: AssuranceEvidenceClient['reviewStatus']): 'nominal' | 'warning' | 'critical' {
  switch (status) {
    case 'APPROVED':
      return 'nominal';
    case 'REJECTED':
      return 'critical';
    default:
      return 'warning';
  }
}

export function vaptSeverityTone(sev: VaptSeverity): 'critical' | 'warning' | 'neutral' {
  if (sev === 'CRITICAL' || sev === 'HIGH') return 'critical';
  if (sev === 'MEDIUM') return 'warning';
  return 'neutral';
}

export function vaptStatusTone(status: VaptFindingStatus): 'nominal' | 'warning' | 'critical' | 'neutral' {
  if (status === 'VERIFIED_CLOSED') return 'nominal';
  if (status === 'OPEN') return 'critical';
  if (status === 'IN_REMEDIATION' || status === 'READY_FOR_RETEST') return 'warning';
  return 'neutral';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateShort(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toISOString().slice(0, 10);
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}
