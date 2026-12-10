"use client";

import { useEffect, useState, useCallback } from "react";
import { ShareModal } from "./share-modal";
import { MoveFileModal } from "./move-file-modal";

export type FileItem = {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  createdAt: string;
  folderId?: string | null;
  folder?: { id: string; name: string } | null;
  shareLinks?: Array<{
    id: string;
    token: string;
    createdAt: string;
    expiresAt?: string | null;
    hasPassword?: boolean;
  }>;
  _count?: { shares: number };
};

export type FolderItem = {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: string;
  updatedAt: string;
  _count: {
    children: number;
    files: number;
  };
};

type BreadcrumbItem = {
  id: string | null;
  name: string;
};

type FileListProps = {
  refreshTrigger?: number;
  currentFolderId?: string | null;
  onFolderChange?: (folderId: string | null, folderName: string) => void;
};

export function FileList({
  refreshTrigger,
  currentFolderId = null,
  onFolderChange,
}: FileListProps) {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [breadcrumbs, setBreadcrumbs] = useState<BreadcrumbItem[]>([
    { id: null, name: "Mon Drive" },
  ]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Actions fichiers
  const [deletingFileId, setDeletingFileId] = useState<string | null>(null);
  const [activeShare, setActiveShare] = useState<FileItem | null>(null);
  const [movingFile, setMovingFile] = useState<FileItem | null>(null);

  // Actions dossiers
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [savingFolder, setSavingFolder] = useState(false);
  const [folderActionError, setFolderActionError] = useState<string | null>(null);

  const [renamingFolder, setRenamingFolder] = useState<FolderItem | null>(null);
  const [renameInput, setRenameInput] = useState("");
  const [deletingFolderId, setDeletingFolderId] = useState<string | null>(null);

  const reloadAll = useCallback(async () => {
    try {
      const parentParam = currentFolderId ?? "root";
      const [filesRes, foldersRes] = await Promise.all([
        fetch(`/api/files?folderId=${parentParam}`),
        fetch(`/api/folders?parentId=${parentParam}`),
      ]);

      if (!filesRes.ok || !foldersRes.ok) {
        throw new Error("Impossible de charger le contenu.");
      }

      const filesData: FileItem[] = await filesRes.json();
      const foldersData = await foldersRes.json();

      setFiles(filesData);
      setFolders(foldersData.folders ?? []);
      setBreadcrumbs(
        foldersData.breadcrumbs ?? [{ id: null, name: "Mon Drive" }]
      );
    } catch {
      setError("Erreur lors de la récupération des éléments.");
    } finally {
      setLoading(false);
    }
  }, [currentFolderId]);

  useEffect(() => {
    let ignore = false;
    const parentParam = currentFolderId ?? "root";

    Promise.all([
      fetch(`/api/files?folderId=${parentParam}`),
      fetch(`/api/folders?parentId=${parentParam}`),
    ])
      .then(async ([filesRes, foldersRes]) => {
        if (!filesRes.ok || !foldersRes.ok) {
          throw new Error("Impossible de charger les données.");
        }
        const filesData: FileItem[] = await filesRes.json();
        const foldersData = await foldersRes.json();
        if (!ignore) {
          setFiles(filesData);
          setFolders(foldersData.folders ?? []);
          setBreadcrumbs(
            foldersData.breadcrumbs ?? [{ id: null, name: "Mon Drive" }]
          );
          setLoading(false);
        }
      })
      .catch(() => {
        if (!ignore) {
          setError("Erreur lors de la récupération des données.");
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [currentFolderId, refreshTrigger]);

  // Création de dossier
  async function handleCreateFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!newFolderName.trim()) return;

    setSavingFolder(true);
    setFolderActionError(null);

    try {
      const res = await fetch("/api/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newFolderName.trim(),
          parentId: currentFolderId,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFolderActionError(data.error ?? "Échec de création du dossier.");
        return;
      }

      setNewFolderName("");
      setIsCreatingFolder(false);
      reloadAll();
    } catch {
      setFolderActionError("Erreur réseau lors de la création du dossier.");
    } finally {
      setSavingFolder(false);
    }
  }

  // Renommage de dossier
  async function handleRenameFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!renamingFolder || !renameInput.trim()) return;

    setSavingFolder(true);
    setFolderActionError(null);

    try {
      const res = await fetch(`/api/folders/${renamingFolder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: renameInput.trim() }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFolderActionError(data.error ?? "Échec du renommage.");
        return;
      }

      setRenamingFolder(null);
      setRenameInput("");
      reloadAll();
    } catch {
      setFolderActionError("Erreur réseau lors du renommage.");
    } finally {
      setSavingFolder(false);
    }
  }

  // Suppression de dossier
  async function handleDeleteFolder(folder: FolderItem) {
    const totalItems = folder._count.files + folder._count.children;
    const msg =
      totalItems > 0
        ? `Supprimer définitivement le dossier « ${folder.name} » ainsi que les ${totalItems} élément(s) qu'il contient ?`
        : `Supprimer le dossier « ${folder.name} » ?`;

    if (!window.confirm(msg)) return;

    setDeletingFolderId(folder.id);
    setFolderActionError(null);

    try {
      const res = await fetch(`/api/folders/${folder.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFolderActionError(data.error ?? "Échec de la suppression du dossier.");
        return;
      }
      reloadAll();
    } catch {
      setFolderActionError("Erreur réseau lors de la suppression du dossier.");
    } finally {
      setDeletingFolderId(null);
    }
  }

  // Suppression de fichier
  async function handleDeleteFile(file: FileItem) {
    if (!window.confirm(`Supprimer définitivement « ${file.name} » ?`)) return;
    setDeletingFileId(file.id);
    setError(null);
    try {
      const res = await fetch(`/api/files?id=${encodeURIComponent(file.id)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "La suppression a échoué.");
        return;
      }
      setFiles((prev) => prev.filter((f) => f.id !== file.id));
    } catch {
      setError("Impossible de contacter le serveur.");
    } finally {
      setDeletingFileId(null);
    }
  }

  if (loading) {
    return <p className="text-xs text-zinc-500 py-4 text-center">Chargement des éléments…</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Barre d'arborescence / Fil d'Ariane et actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-zinc-100/70 p-2.5 dark:bg-zinc-800/50">
        <nav aria-label="Fil d'Ariane" className="flex items-center gap-1.5 text-xs flex-wrap">
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <span key={crumb.id ?? "root"} className="flex items-center gap-1.5">
                {idx > 0 && <span className="text-zinc-400">/</span>}
                {isLast ? (
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {idx === 0 ? "🏠 " : "📁 "}
                    {crumb.name}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onFolderChange?.(crumb.id, crumb.name)}
                    className="text-zinc-600 hover:text-blue-600 dark:text-zinc-400 dark:hover:text-blue-400 font-medium transition"
                  >
                    {idx === 0 ? "🏠 " : "📁 "}
                    {crumb.name}
                  </button>
                )}
              </span>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => {
            setIsCreatingFolder((prev) => !prev);
            setFolderActionError(null);
          }}
          className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-zinc-800 shadow-2xs border border-zinc-200 hover:bg-zinc-50 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700 dark:hover:bg-zinc-700 transition"
        >
          <span>+</span>
          <span>Nouveau dossier</span>
        </button>
      </div>

      {/* Formulaire de création de dossier */}
      {isCreatingFolder && (
        <form
          onSubmit={handleCreateFolder}
          className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/50 p-3 dark:border-blue-900 dark:bg-blue-950/30"
        >
          <span className="text-sm">📁</span>
          <input
            type="text"
            autoFocus
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="Nom du dossier…"
            disabled={savingFolder}
            className="flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500/40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          />
          <button
            type="submit"
            disabled={savingFolder || !newFolderName.trim()}
            className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 transition"
          >
            {savingFolder ? "…" : "Créer"}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsCreatingFolder(false);
              setNewFolderName("");
              setFolderActionError(null);
            }}
            className="rounded-lg bg-zinc-200/80 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-300 dark:bg-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-600"
          >
            Annuler
          </button>
        </form>
      )}

      {/* Formulaire de renommage de dossier */}
      {renamingFolder && (
        <form
          onSubmit={handleRenameFolder}
          className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-800/40"
        >
          <span className="text-xs text-zinc-500">Renommer :</span>
          <input
            type="text"
            autoFocus
            value={renameInput}
            onChange={(e) => setRenameInput(e.target.value)}
            disabled={savingFolder}
            className="flex-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500/40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          />
          <button
            type="submit"
            disabled={savingFolder || !renameInput.trim()}
            className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
          >
            {savingFolder ? "…" : "Enregistrer"}
          </button>
          <button
            type="button"
            onClick={() => {
              setRenamingFolder(null);
              setRenameInput("");
            }}
            className="rounded-lg bg-zinc-200/80 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-300 dark:bg-zinc-700 dark:text-zinc-300"
          >
            Annuler
          </button>
        </form>
      )}

      {/* Messages d'erreur */}
      {folderActionError && (
        <p className="text-xs text-red-600 dark:text-red-400">{folderActionError}</p>
      )}
      {error && <p className="text-xs text-red-600 py-1">{error}</p>}

      {/* Grille / Liste des Dossiers */}
      {folders.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
            Dossiers ({folders.length})
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {folders.map((folder) => {
              const totalItems = folder._count.files + folder._count.children;
              const isDeleting = deletingFolderId === folder.id;
              return (
                <div
                  key={folder.id}
                  className="group flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white p-2.5 hover:border-blue-300 hover:bg-blue-50/20 transition dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-blue-900 dark:hover:bg-blue-950/20"
                >
                  <button
                    type="button"
                    onClick={() => onFolderChange?.(folder.id, folder.name)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    title={`Ouvrir « ${folder.name} »`}
                  >
                    <span className="text-lg">📁</span>
                    <div className="flex flex-col min-w-0">
                      <span className="font-medium text-xs text-zinc-900 dark:text-zinc-100 truncate group-hover:text-blue-600 dark:group-hover:text-blue-400">
                        {folder.name}
                      </span>
                      <span className="text-[10px] text-zinc-400">
                        {totalItems} élément{totalItems > 1 ? "s" : ""}
                      </span>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingFolder(folder);
                        setRenameInput(folder.name);
                        setFolderActionError(null);
                      }}
                      title="Renommer"
                      className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition text-xs"
                    >
                      ✏️
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteFolder(folder)}
                      disabled={isDeleting}
                      title="Supprimer le dossier"
                      className="p-1 text-zinc-400 hover:text-red-600 dark:hover:text-red-400 disabled:opacity-50 transition text-xs"
                    >
                      <TrashIcon />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Liste des Fichiers */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400 uppercase tracking-wider">
          Fichiers ({files.length})
        </span>

        {files.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 p-6 text-center text-xs text-zinc-400">
            {folders.length > 0
              ? "Aucun fichier à ce niveau."
              : "Ce dossier est vide."}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {files.map((file) => {
              const latestLink = file.shareLinks?.[0];
              const hasLink = Boolean(latestLink);
              const isPasswordProtected = Boolean(latestLink?.hasPassword);
              const linkExpiresAt = latestLink?.expiresAt
                ? new Date(latestLink.expiresAt)
                : null;
              const isLinkExpired = Boolean(
                linkExpiresAt && linkExpiresAt < new Date()
              );
              const recipientCount = file._count?.shares ?? 0;
              const isDeleting = deletingFileId === file.id;

              return (
                <div
                  key={file.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-zinc-150 bg-zinc-50/60 p-3 text-sm dark:border-zinc-800 dark:bg-zinc-800/40"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {file.name}
                    </span>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                      {formatSize(file.size)} •{" "}
                      {new Date(file.createdAt).toLocaleDateString("fr-FR")}
                      {hasLink &&
                        (isLinkExpired ? (
                          <span className="ml-2 inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
                            ⚠️ Lien expiré
                          </span>
                        ) : (
                          <span className="ml-2 inline-flex items-center rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                            {isPasswordProtected ? "🔒 " : ""}Lien
                            {linkExpiresAt &&
                              ` (expire le ${linkExpiresAt.toLocaleDateString("fr-FR")})`}
                          </span>
                        ))}
                      {recipientCount > 0 && (
                        <span className="ml-2 inline-flex items-center rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-medium text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                          {recipientCount} utilisateur
                          {recipientCount > 1 ? "s" : ""}
                        </span>
                      )}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setMovingFile(file)}
                      className="rounded-lg bg-zinc-200/80 px-2.5 py-1 text-xs font-medium text-zinc-800 transition hover:bg-zinc-300 dark:bg-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-600"
                      title="Déplacer vers un autre dossier"
                    >
                      Déplacer
                    </button>
                    <a
                      href={`/api/files/${file.id}/download`}
                      download={file.name}
                      className="rounded-lg bg-zinc-200/80 px-2.5 py-1 text-xs font-medium text-zinc-800 transition hover:bg-zinc-300 dark:bg-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-600"
                      title="Télécharger directement"
                    >
                      Télécharger
                    </a>
                    <button
                      type="button"
                      onClick={() => setActiveShare(file)}
                      className="rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-medium text-white transition hover:bg-blue-700"
                      title="Partager avec un utilisateur ou par lien"
                    >
                      Partager
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteFile(file)}
                      disabled={isDeleting}
                      aria-label={`Supprimer ${file.name}`}
                      title={`Supprimer ${file.name}`}
                      className="inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 disabled:cursor-not-allowed dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:border-red-800 dark:hover:bg-red-950 dark:hover:text-red-400"
                    >
                      <TrashIcon />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modale de déplacement de fichier */}
      {movingFile && (
        <MoveFileModal
          fileId={movingFile.id}
          fileName={movingFile.name}
          currentFolderId={movingFile.folderId}
          onClose={() => setMovingFile(null)}
          onMoved={reloadAll}
        />
      )}

      {/* Modale de partage de fichier */}
      {activeShare && (
        <ShareModal
          fileId={activeShare.id}
          fileName={activeShare.name}
          initialShareUrl={
            activeShare.shareLinks?.[0]
              ? `${typeof window !== "undefined" ? window.location.origin : ""}/share/${activeShare.shareLinks[0].token}`
              : null
          }
          initialHasPassword={Boolean(activeShare.shareLinks?.[0]?.hasPassword)}
          initialExpiresAt={activeShare.shareLinks?.[0]?.expiresAt ?? null}
          onClose={() => setActiveShare(null)}
          onChanged={reloadAll}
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

function TrashIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M3 6h18" />
      <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </svg>
  );
}
