"use client";

import { useState } from "react";
import type { StorageQuotaInfo } from "@/lib/format-size";
import { UploadForm } from "./upload-form";
import { FileList } from "./file-list";
import { SharedFileList } from "./shared-file-list";
import { StorageQuotaBar } from "./storage-quota-bar";

export function FileSection({
  initialQuota = null,
}: {
  initialQuota?: StorageQuotaInfo | null;
}) {
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [quotaTrigger, setQuotaTrigger] = useState(0);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [currentFolderName, setCurrentFolderName] = useState<string>("Mon Drive");

  function handleFolderChange(folderId: string | null, folderName: string) {
    setCurrentFolderId(folderId);
    setCurrentFolderName(folderName);
  }

  function refreshAll() {
    setRefreshTrigger((prev) => prev + 1);
    setQuotaTrigger((prev) => prev + 1);
  }

  function refreshQuota() {
    setQuotaTrigger((prev) => prev + 1);
  }

  return (
    <div className="flex flex-col gap-6">
      <StorageQuotaBar initialQuota={initialQuota} refreshTrigger={quotaTrigger} />

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          Uploader un fichier
        </h2>
        <UploadForm
          currentFolderId={currentFolderId}
          currentFolderName={currentFolderName}
          onSuccess={refreshAll}
          onQuotaRefresh={refreshQuota}
        />
      </section>

      <section className="flex flex-col gap-3 pt-4 border-t border-zinc-100 dark:border-zinc-800">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Mes fichiers &amp; dossiers
          </h2>
          <button
            type="button"
            onClick={refreshAll}
            className="text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-300"
            title="Rafraîchir la liste"
          >
            Actualiser
          </button>
        </div>
        <FileList
          refreshTrigger={refreshTrigger}
          currentFolderId={currentFolderId}
          onFolderChange={handleFolderChange}
          onStorageChange={refreshQuota}
        />
      </section>

      <section className="flex flex-col gap-3 pt-4 border-t border-zinc-100 dark:border-zinc-800">
        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          Fichiers partagés avec moi
        </h2>
        <SharedFileList refreshTrigger={refreshTrigger} />
      </section>
    </div>
  );
}
