export const DEFAULT_STORAGE_QUOTA_BYTES = 1024 * 1024 * 1024; // 1 Go

export type StorageQuotaInfo = {
  usedBytes: number;
  quotaBytes: number;
  remainingBytes: number;
  percentage: number;
};

export function formatStorageSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} Go`;
}

export function buildStorageQuotaInfo(usedBytes: number, quotaBytes: number): StorageQuotaInfo {
  const safeUsed = Math.max(0, usedBytes);
  const safeQuota = Math.max(0, quotaBytes);
  const remainingBytes = Math.max(0, safeQuota - safeUsed);
  const percentage =
    safeQuota > 0 ? Math.min(100, Math.round((safeUsed / safeQuota) * 1000) / 10) : 100;

  return {
    usedBytes: safeUsed,
    quotaBytes: safeQuota,
    remainingBytes,
    percentage,
  };
}
