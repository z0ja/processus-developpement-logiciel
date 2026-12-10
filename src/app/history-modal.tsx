"use client";

import { useEffect, useState } from "react";
import { isPreviewable } from "@/lib/file-preview";

type VersionEntry = {
  id: string;
  version: number;
  name: string;
  mimeType: string;
  size: number;
  createdAt: string;
  author: { id: string; email: string } | null;
};

type VersionsResponse = {
  fileId: string;
  fileName: string;
  currentVersion: number;
  versions: VersionEntry[];
};

type HistoryModalProps = {
  fileId: string;
  fileName: string;
  onClose: () => void;
};

// US-G2 : modale d'historique des versions d'un fichier (versions, auteur, date, téléchargement).
export function HistoryModal({ fileId, fileName, onClose }: HistoryModalProps) {
  const [data, setData] = useState<VersionsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    let ignore = false;
    fetch(`/api/files/${fileId}/versions`)
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(body.error ?? "Impossible de charger l'historique.");
        }
        return body as VersionsResponse;
      })
      .then((payload) => {
        if (!ignore) {
          setData(payload);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!ignore) {
          setError(err instanceof Error ? err.message : "Impossible de charger l'historique.");
        }
      });
    return () => {
      ignore = true;
    };
  }, [fileId]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-modal-title"
    >
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900 dark:border dark:border-zinc-800">
        <div className="flex items-start justify-between gap-2 mb-4">
          <div className="min-w-0">
            <h2
              id="history-modal-title"
              className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100"
            >
              Historique des versions
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">{fileName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            aria-label="Fermer"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto pr-1">
          {error ? (
            <p className="text-xs text-red-600 py-2">{error}</p>
          ) : data === null ? (
            <p className="text-xs text-zinc-500 py-6 text-center">Chargement de l&apos;historique…</p>
          ) : data.versions.length === 0 ? (
            <p className="text-xs text-zinc-500 py-6 text-center">Aucune version enregistrée.</p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {data.versions.map((entry) => {
                const isCurrent = entry.version === data.currentVersion;
                const formattedDate = new Date(entry.createdAt).toLocaleString("fr-FR", {
                  dateStyle: "short",
                  timeStyle: "short",
                });
                const downloadUrl = `/api/files/${fileId}/versions/${entry.id}/download`;

                return (
                  <li
                    key={entry.id}
                    className="flex flex-col gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-800/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="inline-flex items-center rounded-full bg-zinc-200 px-2 py-0.5 text-[11px] font-semibold text-zinc-800 dark:bg-zinc-700 dark:text-zinc-200">
                          v{entry.version}
                        </span>
                        {isCurrent && (
                          <span className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                            Actuelle
                          </span>
                        )}
                        <span className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                          {entry.name}
                        </span>
                      </div>
                      <span className="text-zinc-500 dark:text-zinc-400 shrink-0">
                        {formatSize(entry.size)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-500 dark:text-zinc-400 truncate">
                        Par{" "}
                        <strong className="font-medium text-zinc-700 dark:text-zinc-300">
                          {entry.author?.email ?? "Compte supprimé"}
                        </strong>{" "}
                        • {formattedDate}
                      </span>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isPreviewable(entry.mimeType, entry.name) && (
                          <a
                            href={`${downloadUrl}?mode=open`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-lg bg-zinc-200/80 px-2.5 py-1 text-xs font-medium text-zinc-800 transition hover:bg-zinc-300 dark:bg-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-600"
                            title={`Ouvrir la version ${entry.version}`}
                          >
                            Ouvrir
                          </a>
                        )}
                        <a
                          href={downloadUrl}
                          download={entry.name}
                          className="rounded-lg bg-zinc-200/80 px-2.5 py-1 text-xs font-medium text-zinc-800 transition hover:bg-zinc-300 dark:bg-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-600"
                          title={`Télécharger la version ${entry.version}`}
                        >
                          Télécharger
                        </a>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex justify-end border-t border-zinc-100 pt-4 mt-5 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-zinc-100 px-4 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}
