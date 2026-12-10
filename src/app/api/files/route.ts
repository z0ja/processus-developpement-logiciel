import { getCurrentUser } from "@/lib/current-user";
import { validateUploadedFile } from "@/lib/file-validation";
import { prisma } from "@/lib/prisma";
import { deleteStoredFile, saveFile } from "@/lib/storage";
import {
  checkStorageQuota,
  formatQuotaExceededMessage,
  QuotaExceededError,
  withStorageQuotaReservation,
} from "@/lib/storage-quota";

// US-B1 & US-E2 : upload et validation d'un fichier (multipart/form-data, champ « file »).
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: "Authentification requise." }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "Requête multipart/form-data attendue." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "Aucun fichier fourni (champ « file »)." }, { status: 400 });
  }

  const validation = validateUploadedFile(file);
  if (!validation.valid) {
    return Response.json({ error: validation.error }, { status: validation.status });
  }

  const rawFolderId = formData.get("folderId");
  let targetFolderId: string | null = null;
  if (
    typeof rawFolderId === "string" &&
    rawFolderId.trim() &&
    rawFolderId !== "root" &&
    rawFolderId !== "null"
  ) {
    const folder = await prisma.folder.findFirst({
      where: { id: rawFolderId.trim(), ownerId: user.id },
      select: { id: true },
    });
    if (folder) {
      targetFolderId = folder.id;
    }
  }

  const quotaCheck = await checkStorageQuota(user.id, file.size);
  if (!quotaCheck.allowed) {
    return Response.json(
      {
        error: formatQuotaExceededMessage(quotaCheck.info, file.size),
        code: "QUOTA_EXCEEDED",
        quota: quotaCheck.info,
      },
      { status: 413 }
    );
  }

  const storagePath = await saveFile(file);
  const name = file.name.trim() || "sans-nom";
  const mimeType = file.type || "application/octet-stream";
  try {
    const saved = await withStorageQuotaReservation(user.id, file.size, (tx) =>
      tx.file.create({
        data: {
          name,
          mimeType,
          size: file.size,
          storagePath,
          ownerId: user.id,
          folderId: targetFolderId,
          // US-G1 : l'upload initial est la version 1 du fichier.
          versions: {
            create: { version: 1, name, mimeType, size: file.size, storagePath, authorId: user.id },
          },
        },
        select: {
          id: true,
          name: true,
          mimeType: true,
          size: true,
          version: true,
          createdAt: true,
          folderId: true,
        },
      })
    );
    return Response.json(saved, { status: 201 });
  } catch (error) {
    // Pas de fichier orphelin sur disque si l'enregistrement en base échoue.
    await deleteStoredFile(storagePath);
    if (error instanceof QuotaExceededError) {
      return Response.json(
        { error: error.message, code: "QUOTA_EXCEEDED", quota: error.info },
        { status: 413 }
      );
    }
    throw error;
  }
}

// US-B2, US-F1 & US-F2 : Liste, filtrage par dossier et recherche des fichiers de l'utilisateur connecté avec l'état du partage (US-C1, US-C2).
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: "Authentification requise." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const folderParam = searchParams.get("folderId");
  const query = searchParams.get("q")?.trim() ?? "";

  const whereClause: {
    ownerId: string;
    folderId?: string | null;
    name?: { contains: string; mode: "insensitive" };
  } = {
    ownerId: user.id,
  };

  if (folderParam === "root" || folderParam === "null") {
    whereClause.folderId = null;
  } else if (folderParam && folderParam !== "all") {
    whereClause.folderId = folderParam;
  }

  if (query) {
    whereClause.name = { contains: query, mode: "insensitive" };
  }

  const files = await prisma.file.findMany({
    where: whereClause,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      mimeType: true,
      size: true,
      createdAt: true,
      folderId: true,
      folder: { select: { id: true, name: true } },
      updatedAt: true,
      version: true, // US-G1
      shareLinks: {
        select: {
          id: true,
          token: true,
          createdAt: true,
          password: true,
          expiresAt: true,
          maxDownloads: true,   // ← US-D3
          downloadCount: true,  // ← US-D3
        },
        take: 1,
        orderBy: { createdAt: "desc" },
      },
      _count: { select: { fileShares: true } },
    },
  });

  const sanitized = files.map((f) => ({
    ...f,
    shareLinks: f.shareLinks.map(
      ({ id, token, createdAt, password, expiresAt, maxDownloads, downloadCount }) => ({
        id,
        token,
        createdAt,
        expiresAt,
        hasPassword: Boolean(password),
        maxDownloads,
        downloadCount,
      })
    ),
  }));

  return Response.json(sanitized);
}

// US-B4 : Suppression d'un fichier par son propriétaire.
// Le scoping sur `ownerId` empêche un utilisateur de supprimer le fichier d'un autre.
// Les ShareLink associés sont supprimés automatiquement (onDelete: Cascade dans le schéma).
export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: "Authentification requise." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return Response.json({ error: "Identifiant de fichier requis." }, { status: 400 });
  }

  const file = await prisma.file.findFirst({
    where: { id, ownerId: user.id },
    select: { id: true, storagePath: true, versions: { select: { storagePath: true } } },
  });
  if (!file) {
    return Response.json({ error: "Fichier introuvable." }, { status: 404 });
  }

  // Best-effort : on supprime d'abord les blobs physiques de toutes les versions
  // (US-G1). S'ils n'existent déjà plus sur le disque, on continue pour nettoyer
  // la base dans tous les cas.
  const storagePaths = new Set([file.storagePath, ...file.versions.map((v) => v.storagePath)]);
  for (const storagePath of storagePaths) {
    try {
      await deleteStoredFile(storagePath);
    } catch (err) {
      console.error("Suppression du fichier physique échouée", err);
    }
  }

  await prisma.file.delete({ where: { id: file.id } });

  return Response.json({ ok: true });
}
