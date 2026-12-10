"use client";

import { useEffect, useState } from "react";

type FolderItem = {
  id: string;
  name: string;
  parentId: string | null;
};

type MoveFileModalProps = {
  fileId: string;
  fileName: string;
  currentFolderId?: string | null;
  onClose: () => void;
  onMoved: () => void;
};

export function MoveFileModal({
  fileId,
  fileName,
  currentFolderId = null,
  onClose,
  onMoved,
}: MoveFileModalProps) {
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(
    currentFolderId
  );
  const [moving, setMoving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    fetch("/api/folders?all=true")
      .then((res) => {
        if (!res.ok) throw new Error("Impossible de charger les dossiers.");
        return res.json();
      })
      .then((data) => {
        if (!ignore) {
          setFolders(data.folders ?? []);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!ignore) {
          setError("Erreur lors de la récupération des dossiers.");
          setLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, []);

  async function handleMove() {
    if (selectedFolderId === currentFolderId) {
      onClose();
      return;
    }

    setMoving(true);
    setError(null);

    try {
      const res = await fetch(`/api/files/${fileId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folderId: selectedFolderId }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error ?? "Échec du déplacement.");
        return;
      }

      onMoved();
      onClose();
    } catch {
      setError("Erreur réseau lors du déplacement.");
    } finally {
      setMoving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl dark:bg-zinc-900 dark:border dark:border-zinc-800 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Déplacer le fichier
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate max-w-xs mt-0.5">
              {fileName}
            </p>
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

        <p className="text-xs text-zinc-600 dark:text-zinc-400">
          Choisissez l&apos;emplacement de destination :
        </p>

        {loading ? (
          <p className="text-xs text-zinc-500 py-3 text-center">
            Chargement des dossiers…
          </p>
        ) : (
          <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto pr-1">
            {/* Racine : Mon Drive */}
            <button
              type="button"
              onClick={() => setSelectedFolderId(null)}
              className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition text-left ${
                selectedFolderId === null
                  ? "bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800"
                  : "bg-zinc-50 text-zinc-800 hover:bg-zinc-100 dark:bg-zinc-800/60 dark:text-zinc-200 dark:hover:bg-zinc-800"
              }`}
            >
              <span className="flex items-center gap-2">
                <span>🏠</span>
                <span>Mon Drive (Racine)</span>
              </span>
              {currentFolderId === null && (
                <span className="text-[10px] text-zinc-400 font-normal">
                  Actuel
                </span>
              )}
            </button>

            {/* Liste des dossiers */}
            {folders.map((folder) => {
              const isSelected = selectedFolderId === folder.id;
              const isCurrent = currentFolderId === folder.id;
              return (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => setSelectedFolderId(folder.id)}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition text-left ${
                    isSelected
                      ? "bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800"
                      : "bg-zinc-50 text-zinc-800 hover:bg-zinc-100 dark:bg-zinc-800/60 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span>📁</span>
                    <span className="truncate">{folder.name}</span>
                  </span>
                  {isCurrent && (
                    <span className="text-[10px] text-zinc-400 font-normal shrink-0">
                      Actuel
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {error && (
          <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-zinc-100 px-3.5 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={handleMove}
            disabled={moving || loading || selectedFolderId === currentFolderId}
            className="rounded-full bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 transition"
          >
            {moving ? "Déplacement…" : "Déplacer ici"}
          </button>
        </div>
      </div>
    </div>
  );
}
