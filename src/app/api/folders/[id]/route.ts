import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { deleteStoredFile } from "@/lib/storage";

// US-F1 : Détails d'un dossier
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: "Authentification requise." }, { status: 401 });
  }

  const { id } = await params;
  const folder = await prisma.folder.findFirst({
    where: { id, ownerId: user.id },
    select: {
      id: true,
      name: true,
      parentId: true,
      createdAt: true,
      updatedAt: true,
      _count: {
        select: {
          children: true,
          files: true,
        },
      },
    },
  });

  if (!folder) {
    return Response.json({ error: "Dossier introuvable." }, { status: 404 });
  }

  return Response.json(folder);
}

// US-F1 : Renommer ou déplacer un dossier
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: "Authentification requise." }, { status: 401 });
  }

  const { id } = await params;
  const folder = await prisma.folder.findFirst({
    where: { id, ownerId: user.id },
  });

  if (!folder) {
    return Response.json({ error: "Dossier introuvable." }, { status: 404 });
  }

  let body: { name?: unknown; parentId?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Corps JSON attendu." }, { status: 400 });
  }

  const updateData: { name?: string; parentId?: string | null } = {};

  // Renommage
  if ("name" in body) {
    if (typeof body.name !== "string" || !body.name.trim()) {
      return Response.json({ error: "Le nom du dossier est requis." }, { status: 400 });
    }
    const trimmed = body.name.trim();
    if (trimmed.length > 100) {
      return Response.json(
        { error: "Le nom ne peut pas dépasser 100 caractères." },
        { status: 400 }
      );
    }
    if (/[/\\]/.test(trimmed)) {
      return Response.json(
        { error: "Le nom ne peut pas contenir de barres obliques (/ ou \\)." },
        { status: 400 }
      );
    }

    // Vérifier l'unicité du nom dans le même parent
    const targetParent = "parentId" in body
      ? (body.parentId === "root" || !body.parentId ? null : String(body.parentId))
      : folder.parentId;

    const existing = await prisma.folder.findFirst({
      where: {
        ownerId: user.id,
        parentId: targetParent,
        name: trimmed,
        NOT: { id: folder.id },
      },
    });

    if (existing) {
      return Response.json(
        { error: "Un dossier avec ce nom existe déjà à cet emplacement." },
        { status: 409 }
      );
    }

    updateData.name = trimmed;
  }

  // Déplacement de dossier
  if ("parentId" in body) {
    const rawTarget = body.parentId;
    const targetParentId =
      rawTarget === "root" || rawTarget === null || rawTarget === ""
        ? null
        : String(rawTarget);

    if (targetParentId === folder.id) {
      return Response.json(
        { error: "Impossible de déplacer un dossier dans lui-même." },
        { status: 400 }
      );
    }

    if (targetParentId) {
      const parent = await prisma.folder.findFirst({
        where: { id: targetParentId, ownerId: user.id },
      });
      if (!parent) {
        return Response.json(
          { error: "Dossier parent de destination introuvable." },
          { status: 404 }
        );
      }

      // Vérifier que la destination n'est pas un descendant (anti-cycle)
      let currentCheck: string | null = parent.parentId;
      while (currentCheck) {
        if (currentCheck === folder.id) {
          return Response.json(
            { error: "Impossible de déplacer un dossier dans l'un de ses propres sous-dossiers." },
            { status: 400 }
          );
        }
        const ancestor = await prisma.folder.findUnique({
          where: { id: currentCheck },
          select: { parentId: true },
        });
        currentCheck = ancestor?.parentId ?? null;
      }
    }

    updateData.parentId = targetParentId;
  }

  const updated = await prisma.folder.update({
    where: { id: folder.id },
    data: updateData,
    select: {
      id: true,
      name: true,
      parentId: true,
      updatedAt: true,
    },
  });

  return Response.json(updated);
}

// US-F1 : Suppression récursive d'un dossier
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: "Authentification requise." }, { status: 401 });
  }

  const { id } = await params;
  const folder = await prisma.folder.findFirst({
    where: { id, ownerId: user.id },
  });

  if (!folder) {
    return Response.json({ error: "Dossier introuvable." }, { status: 404 });
  }

  // Récupérer tous les IDs des dossiers dans le sous-arbre (récursif)
  const allSubtreeIds = [folder.id];
  let toProcess = [folder.id];

  while (toProcess.length > 0) {
    const children = await prisma.folder.findMany({
      where: {
        parentId: { in: toProcess },
        ownerId: user.id,
      },
      select: { id: true },
    });
    const childIds = children.map((c) => c.id);
    allSubtreeIds.push(...childIds);
    toProcess = childIds;
  }

  // Récupérer tous les fichiers physiques (y compris toutes leurs versions, US-G1) contenus dans ce sous-arbre
  const filesToDelete = await prisma.file.findMany({
    where: {
      folderId: { in: allSubtreeIds },
      ownerId: user.id,
    },
    select: {
      id: true,
      storagePath: true,
      versions: { select: { storagePath: true } },
    },
  });

  const storagePaths = new Set<string>();
  for (const f of filesToDelete) {
    storagePaths.add(f.storagePath);
    for (const v of f.versions) {
      storagePaths.add(v.storagePath);
    }
  }

  // Suppression des blobs physiques sur le disque (best-effort)
  await Promise.allSettled(
    Array.from(storagePaths).map((storagePath) => deleteStoredFile(storagePath))
  );

  // La suppression du dossier racine du sous-arbre cascade en base sur Prisma
  await prisma.folder.delete({
    where: { id: folder.id },
  });

  return Response.json({ ok: true, deletedFilesCount: filesToDelete.length });
}
