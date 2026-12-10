"use client";

import { useEffect, useState } from "react";
import { formatStorageSize, type StorageQuotaInfo } from "@/lib/format-size";

type StorageQuotaBarProps = {
  initialQuota?: StorageQuotaInfo | null;
  refreshTrigger?: number;
};

// US-E3 : barre de progression affichant l'espace de stockage utilisé et disponible.
export function StorageQuotaBar({
  initialQuota = null,
  refreshTrigger = 0,
}: StorageQuotaBarProps) {
  const [quota, setQuota] = useState<StorageQuotaInfo | null>(initialQuota);
  const [error, setError] = useState(false);

  useEffect(() => {
    // Si initialQuota a déjà été fourni côté serveur au premier rendu, inutile de refetch immédiatement.
    if (refreshTrigger === 0 && initialQuota !== null) {
      return;
    }

    let ignore = false;
    fetch("/api/storage", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data: StorageQuotaInfo) => {
        if (!ignore) {
          setQuota(data);
          setError(false);
        }
      })
      .catch(() => {
        if (!ignore) setError(true);
      });

    return () => {
      ignore = true;
    };
  }, [refreshTrigger, initialQuota]);

  if (error && !quota) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-800/40 dark:text-zinc-400">
        Impossible de charger l&apos;espace de stockage disponible.
      </div>
    );
  }

  if (!quota) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-800/40">
        <div className="h-3 w-36 animate-pulse rounded bg-zinc-200 dark:bg-zinc-700" />
        <div className="mt-2 h-2.5 w-full animate-pulse rounded-full bg-zinc-200 dark:bg-zinc-700" />
      </div>
    );
  }

  const rawPercent =
    quota.quotaBytes > 0 ? (quota.usedBytes / quota.quotaBytes) * 100 : 100;
  const visualWidth =
    quota.usedBytes === 0 ? 0 : Math.max(1.5, Math.min(100, rawPercent));

  const isFull = quota.remainingBytes === 0;
  const isCritical = quota.percentage >= 90;
  const isWarning = quota.percentage >= 75;

  const barColorClass = isCritical
    ? "bg-red-600 dark:bg-red-500"
    : isWarning
      ? "bg-amber-500"
      : "bg-blue-600 dark:bg-blue-500";

  return (
    <section
      aria-label="Quota de stockage"
      className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-800/40"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
          Espace de stockage
        </span>
        <span className="font-medium text-zinc-600 dark:text-zinc-300">
          {formatStorageSize(quota.usedBytes)} / {formatStorageSize(quota.quotaBytes)}
          <span className="ml-1.5 text-zinc-400 dark:text-zinc-500">
            ({quota.percentage.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %)
          </span>
        </span>
      </div>

      <div
        role="progressbar"
        aria-label="Espace de stockage utilisé"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(quota.percentage)}
        className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700"
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ease-out ${barColorClass}`}
          style={{ width: `${visualWidth}%` }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
        <span>
          Disponible :{" "}
          <strong className="font-medium text-zinc-700 dark:text-zinc-200">
            {formatStorageSize(quota.remainingBytes)}
          </strong>
        </span>
        {isFull ? (
          <span className="font-medium text-red-600 dark:text-red-400">
            Quota atteint — supprimez des fichiers pour libérer de l&apos;espace
          </span>
        ) : isCritical ? (
          <span className="font-medium text-red-600 dark:text-red-400">
            Espace presque plein
          </span>
        ) : isWarning ? (
          <span className="font-medium text-amber-600 dark:text-amber-400">
            Espace limité
          </span>
        ) : null}
      </div>
    </section>
  );
}
