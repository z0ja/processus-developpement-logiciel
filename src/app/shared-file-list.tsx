"use client";

import { useEffect, useState } from "react";
import { isEditableText, isPreviewable } from "@/lib/file-preview";
import { SHARE_PERMISSION_LABELS, type SharePermission } from "@/lib/share-permission";
import { TextEditorModal } from "./text-editor-modal";
import { HistoryModal } from "./history-modal";

type SharedFileItem = {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  createdAt: string;
  ownerEmail: string;
  sharedAt: string;
  // US-H1 : droit reçu et version courante (pour l'éditeur).
  permission: SharePermission;
  version: number;
};

// US-C2 / US-C3 : fichiers que d'autres utilisateurs ont partagés avec l'utilisateur connecté.
// US-H1 : en lecture-écriture, le destinataire peut modifier le fichier (nouvelle version).
export function SharedFileList({ refreshTrigger }: { refreshTrigger?: number }) {
  const [files, setFiles] = useState<SharedFileItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeEdit, setActiveEdit] = useState<SharedFileItem | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Incrémenté après une modification pour recharger la liste.
  const [reloadCount, setReloadCount] = useState(0);
  const [activeHistory, setActiveHistory] = useState<SharedFileItem | null>(null);

  useEffect(() => {
    let ignore = false;
    fetch("/api/shared")
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data: SharedFileItem[]) => {
        if (!ignore) {
          setFiles(data);
          setError(null);
        }
      })
      .catch(() => {
        if (!ignore) setError("Erreur lors de la récupération des fichiers partagés.");
      });
    return () => {
      ignore = true;
    };
  }, [refreshTrigger, reloadCount]);

  // US-H1 : remplacement d'un fichier partagé en lecture-écriture par une nouvelle version.
  async function handleNewVersion(file: SharedFileItem, upload: File) {
    setUpdatingId(file.id);
    setActionError(null);
    setNotice(null);
    try {
      const body = new FormData();
      body.append("file", upload);
      const res = await fetch(`/api/files/${file.id}/versions`, { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(data.error ?? "La modification a échoué.");
        return;
      }
      setNotice(`« ${data.name} » mis à jour (version ${data.version}).`);
      setReloadCount((n) => n + 1);
    } catch {
      setActionError("Impossible de contacter le serveur.");
    } finally {
      setUpdatingId(null);
    }
  }

  if (error) {
    return <p className="text-xs text-red-600 py-2">{error}</p>;
  }

  if (files === null) {
    return <p className="text-xs text-zinc-500 py-4 text-center">Chargement…</p>;
  }

  if (files.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 p-6 text-center text-xs text-zinc-500">
        Aucun fichier partagé avec vous pour l&apos;instant.
      </div>
    );
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredFiles = normalizedQuery
    ? files.filter((file) => file.name.toLowerCase().includes(normalizedQuery))
    : files;

  return (
    <div className="flex flex-col gap-2.5">
      {actionError && <p className="text-xs text-red-600 dark:text-red-400">{actionError}</p>}
      {notice && <p className="text-xs text-green-700 dark:text-green-400">{notice}</p>}
      <input
        type="search"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        placeholder="Rechercher dans les fichiers partagés…"
        aria-label="Rechercher dans les fichiers partagés"
        className="w-full rounded-xl border border-zinc-200 bg-zinc-50/60 px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 dark:border-zinc-800 dark:bg-zinc-800/40 dark:text-zinc-100"
      />

      {filteredFiles.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 p-6 text-center text-xs text-zinc-500">
          Aucun fichier partagé ne correspond à « {searchQuery.trim()} ».
        </div>
      ) : (
        filteredFiles.map((file) => (
          <div
            key={file.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-zinc-150 bg-zinc-50/60 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-800/40"
          >
            <div className="flex flex-col min-w-0">
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="font-medium text-zinc-900 dark:text-zinc-100 truncate">{file.name}</span>
                <span
                  className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                    file.permission === "WRITE"
                      ? "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                      : "bg-zinc-200/80 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300"
                  }`}
                  title="Droit accordé par le propriétaire"
                >
                  {SHARE_PERMISSION_LABELS[file.permission]}
                </span>
              </span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                De <strong className="font-medium">{file.ownerEmail}</strong> • {formatSize(file.size)} •{" "}
                {new Date(file.sharedAt).toLocaleDateString("fr-FR")}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {isPreviewable(file.mimeType, file.name) && (
                <a
                  href={`/api/files/${file.id}/open`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg bg-zinc-200/80 px-2.5 py-1 text-xs font-medium text-zinc-800 transition hover:bg-zinc-300 dark:bg-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-600"
                  title="Ouvrir dans un nouvel onglet"
                >
                  Ouvrir
                </a>
              )}
              <a
                href={`/api/files/${file.id}/download`}
                download={file.name}
                className="rounded-lg bg-zinc-200/80 px-2.5 py-1 text-xs font-medium text-zinc-800 transition hover:bg-zinc-300 dark:bg-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-600"
              >
                Télécharger
              </a>
              {file.permission === "WRITE" &&
                (isEditableText(file.mimeType, file.name, file.size) ? (
                  <button
                    type="button"
                    onClick={() => setActiveEdit(file)}
                    className="rounded-lg bg-zinc-200/80 px-2.5 py-1 text-xs font-medium text-zinc-800 transition hover:bg-zinc-300 dark:bg-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-600"
                    title="Modifier le contenu dans l'éditeur"
                  >
                    Modifier
                  </button>
                ) : (
                  <label
                    className={`rounded-lg bg-zinc-200/80 px-2.5 py-1 text-xs font-medium text-zinc-800 transition hover:bg-zinc-300 dark:bg-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-600 ${
                      updatingId === file.id ? "pointer-events-none opacity-50" : "cursor-pointer"
                    }`}
                    title="Remplacer par une nouvelle version (upload)"
                  >
                    {updatingId === file.id ? "Envoi…" : "Remplacer"}
                    <input
                      type="file"
                      className="sr-only"
                      disabled={updatingId === file.id}
                      aria-label={`Nouvelle version de ${file.name}`}
                      onChange={(event) => {
                        const upload = event.target.files?.[0];
                        event.target.value = "";
                        if (upload) handleNewVersion(file, upload);
                      }}
                    />
                  </label>
                ))}
              <button
                type="button"
                onClick={() => setActiveHistory(file)}
                className="rounded-lg bg-zinc-200/80 px-2.5 py-1 text-xs font-medium text-zinc-800 transition hover:bg-zinc-300 dark:bg-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-600"
                title="Consulter l'historique des versions"
              >
                Historique
              </button>
            </div>
          </div>
        ))
      )}

      {activeEdit && (
        <TextEditorModal
          fileId={activeEdit.id}
          fileName={activeEdit.name}
          mimeType={activeEdit.mimeType}
          version={activeEdit.version}
          onClose={() => setActiveEdit(null)}
          onSaved={() => setReloadCount((n) => n + 1)}
        />
      )}

      {activeHistory && (
        <HistoryModal
          fileId={activeHistory.id}
          fileName={activeHistory.name}
          onClose={() => setActiveHistory(null)}
        />
      )}
    </div>
  );
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}
