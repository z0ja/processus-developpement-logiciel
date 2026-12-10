import { getCurrentUser } from "@/lib/current-user";
import { findAccessibleFile, findEditableFile } from "@/lib/file-access";
import { prisma } from "@/lib/prisma";
import { deleteStoredFile, saveFile } from "@/lib/storage";
import {
  checkStorageQuota,
  formatQuotaExceededMessage,
  QuotaExceededError,
  withStorageQuotaReservation,
} from "@/lib/storage-quota";
import { Prisma } from "@/generated/prisma/client";

// US-G2 : consultation de l'historique des versions d'un fichier
// (numéro de version, nom, taille, date, auteur).
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: "Authentification requise." }, { status: 401 });
  }

  const { id: fileId } = await params;
  const file = await findAccessibleFile(fileId, user.id);
  if (!file) {
    return Response.json({ error: "Fichier introuvable." }, { status: 404 });
  }

  const versions = await prisma.fileVersion.findMany({
    where: { fileId },
    orderBy: { version: "desc" },
    select: {
      id: true,
      version: true,
      name: true,
      mimeType: true,
      size: true,
      createdAt: true,
      author: { select: { id: true, email: true } },
    },
  });

  // Rétro-compatibilité : si le fichier a été uploadé avant US-G1 et n'a pas
  // encore de ligne dans FileVersion, on expose sa version courante.
  const result =
    versions.length > 0
      ? versions
      : [
          {
            id: file.id,
            version: file.version,
            name: file.name,
            mimeType: file.mimeType,
            size: file.size,
            createdAt: file.createdAt,
            author: file.owner,
          },
        ];

  return Response.json({
    fileId: file.id,
    fileName: file.name,
    currentVersion: file.version,
    versions: result,
  });
}

// US-G1 : modification d'un fichier par publication d'une nouvelle version
// (par son propriétaire ou un destinataire en lecture-écriture, US-H1)
// (multipart/form-data, champ « file », et « baseVersion » optionnel envoyé par
// l'éditeur de texte intégré). Le fichier garde son identifiant, donc ses
// liens et partages existants donnent accès à la nouvelle version. L'ancienne
// version est conservée sur disque pour l'historique (US-G2).
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: "Authentification requise." }, { status: 401 });
  }

  const { id: fileId } = await params;
  const existing = await findEditableFile(fileId, user.id);
  if (!existing) {
    // US-H1 : un destinataire en lecture seule voit le fichier, on lui explique pourquoi c'est refusé.
    const readOnlyShare = await prisma.fileShare.findFirst({
      where: { fileId, recipientId: user.id, permission: "READ" },
      select: { id: true },
    });
    if (readOnlyShare) {
      return Response.json(
        { error: "Vous n'avez qu'un droit de lecture sur ce fichier : vous ne pouvez pas le modifier." },
        { status: 403 }
      );
    }
    return Response.json({ error: "Fichier introuvable." }, { status: 404 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "Requête multipart/form-data attendue." }, { status: 400 });
  }

  const upload = formData.get("file");
  if (!(upload instanceof File)) {
    return Response.json({ error: "Aucun fichier fourni (champ « file »)." }, { status: 400 });
  }
  if (upload.size === 0) {
    return Response.json({ error: "Le fichier est vide." }, { status: 400 });
  }

  // L'éditeur de texte envoie la version sur laquelle il a travaillé : si le
  // fichier a changé depuis, on refuse plutôt que d'écraser cette modification.
  const baseVersion = formData.get("baseVersion");
  if (typeof baseVersion === "string" && Number(baseVersion) !== existing.version) {
    return Response.json(
      {
        error: `Le fichier a été modifié entre-temps (version ${existing.version}). Rechargez-le avant d'enregistrer.`,
      },
      { status: 409 }
    );
  }

  const quotaCheck = await checkStorageQuota(existing.ownerId, upload.size);
  if (!quotaCheck.allowed) {
    return Response.json(
      {
        error: formatQuotaExceededMessage(quotaCheck.info, upload.size),
        code: "QUOTA_EXCEEDED",
        quota: quotaCheck.info,
      },
      { status: 413 }
    );
  }

  const name = upload.name.trim() || existing.name;
  const mimeType = upload.type || "application/octet-stream";
  const nextVersion = existing.version + 1;
  const storagePath = await saveFile(upload);

  try {
    const updated = await withStorageQuotaReservation(existing.ownerId, upload.size, async (tx) => {
      // L'unicité (fileId, version) fait échouer une modification concurrente.
      await tx.fileVersion.create({
        data: {
          fileId,
          version: nextVersion,
          name,
          mimeType,
          size: upload.size,
          storagePath,
          authorId: user.id,
        },
      });
      return tx.file.update({
        // La condition sur la version empêche d'écraser une modification faite entre-temps.
        where: { id: fileId, version: existing.version },
        data: { name, mimeType, size: upload.size, storagePath, version: nextVersion },
        select: {
          id: true,
          name: true,
          mimeType: true,
          size: true,
          version: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    });
    return Response.json(updated, { status: 201 });
  } catch (error) {
    // Pas de fichier orphelin sur disque si l'enregistrement en base échoue.
    await deleteStoredFile(storagePath);
    if (error instanceof QuotaExceededError) {
      return Response.json(
        { error: error.message, code: "QUOTA_EXCEEDED", quota: error.info },
        { status: 413 }
      );
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === "P2002" || error.code === "P2025")
    ) {
      return Response.json(
        { error: "Le fichier a été modifié entre-temps. Réessayez." },
        { status: 409 }
      );
    }
    throw error;
  }
}
