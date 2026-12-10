import type { Prisma } from "@/generated/prisma/client";
import {
  buildStorageQuotaInfo,
  DEFAULT_STORAGE_QUOTA_BYTES,
  formatStorageSize,
  type StorageQuotaInfo,
} from "@/lib/format-size";
import { prisma } from "@/lib/prisma";

export function formatQuotaExceededMessage(
  info: StorageQuotaInfo,
  requestedBytes: number
): string {
  if (info.remainingBytes === 0) {
    return `Quota de stockage atteint (${formatStorageSize(info.usedBytes)} / ${formatStorageSize(info.quotaBytes)}). Supprimez des fichiers pour libérer de l'espace.`;
  }
  return `Quota de stockage dépassé : ${formatStorageSize(info.remainingBytes)} disponibles sur ${formatStorageSize(info.quotaBytes)} (requis : ${formatStorageSize(requestedBytes)}).`;
}

export class QuotaExceededError extends Error {
  readonly info: StorageQuotaInfo;
  readonly requestedBytes: number;

  constructor(info: StorageQuotaInfo, requestedBytes: number) {
    super(formatQuotaExceededMessage(info, requestedBytes));
    this.name = "QuotaExceededError";
    this.info = info;
    this.requestedBytes = requestedBytes;
  }
}

/** Calcule l'espace utilisé (toutes versions confondues) et le quota d'un utilisateur. */
export async function getUserStorageInfo(userId: string): Promise<StorageQuotaInfo> {
  const [user, agg] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { storageQuota: true },
    }),
    prisma.fileVersion.aggregate({
      where: { file: { ownerId: userId } },
      _sum: { size: true },
    }),
  ]);

  const quotaBytes = Number(user?.storageQuota ?? DEFAULT_STORAGE_QUOTA_BYTES);
  const usedBytes = Number(agg._sum.size ?? 0);
  return buildStorageQuotaInfo(usedBytes, quotaBytes);
}

/** Vérification rapide avant écriture sur disque. */
export async function checkStorageQuota(
  userId: string,
  additionalBytes: number
): Promise<{ allowed: boolean; info: StorageQuotaInfo }> {
  const info = await getUserStorageInfo(userId);
  return {
    allowed: info.usedBytes + additionalBytes <= info.quotaBytes,
    info,
  };
}

/**
 * Exécute une opération DB après avoir vérifié et verrouillé le quota utilisateur
 * (empêche deux uploads simultanés de dépasser la limite).
 */
export async function withStorageQuotaReservation<T>(
  ownerId: string,
  additionalBytes: number,
  fn: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    // Verrouille la ligne User le temps de la transaction pour sérialiser les uploads concurrents.
    const owner = await tx.user.update({
      where: { id: ownerId },
      data: { storageQuota: { increment: 0 } },
      select: { storageQuota: true },
    });

    const agg = await tx.fileVersion.aggregate({
      where: { file: { ownerId } },
      _sum: { size: true },
    });

    const usedBytes = Number(agg._sum.size ?? 0);
    const quotaBytes = Number(owner.storageQuota);
    const info = buildStorageQuotaInfo(usedBytes, quotaBytes);

    if (usedBytes + additionalBytes > quotaBytes) {
      throw new QuotaExceededError(info, additionalBytes);
    }

    return fn(tx);
  });
}
