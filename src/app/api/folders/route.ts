import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

// US-F1 : Liste des dossiers et fil d'Ariane
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: "Authentification requise." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const all = searchParams.get("all") === "true";

  // Mode "all" : renvoie la liste complète de tous les dossiers de l'utilisateur (utilisé pour les sélecteurs de destination)
  if (all) {
    const allFolders = await prisma.folder.findMany({
      where: { ownerId: user.id },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        parentId: true,
      },
    });
    return Response.json({ folders: allFolders });
  }

  const rawParentId = searchParams.get("parentId");
  const parentId =
    !rawParentId || rawParentId === "root" || rawParentId === "null"
      ? null
      : rawParentId;

  // Récupérer les dossiers enfants du dossier courant
  const folders = await prisma.folder.findMany({
    where: {
      ownerId: user.id,
      parentId,
    },
    orderBy: { name: "asc" },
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

  const breadcrumbs: Array<{ id: string | null; name: string }> = [
    { id: null, name: "Mon Drive" },
  ];

  let currentFolder = null;
  if (parentId) {
    currentFolder = await prisma.folder.findFirst({
      where: { id: parentId, ownerId: user.id },
      select: { id: true, name: true, parentId: true },
    });

    if (!currentFolder) {
      return Response.json({ error: "Dossier introuvable." }, { status: 404 });
    }

    // Remonter les ancêtres pour construire le fil d'Ariane
    const ancestors: Array<{ id: string; name: string }> = [];
    let currId: string | null = currentFolder.id;
    while (currId) {
      const f: { id: string; name: string; parentId: string | null } | null =
        await prisma.folder.findFirst({
          where: { id: currId, ownerId: user.id },
          select: { id: true, name: true, parentId: true },
        });
      if (!f) break;
      ancestors.unshift({ id: f.id, name: f.name });
      currId = f.parentId;
    }
    breadcrumbs.push(...ancestors);
  }

  return Response.json({
    folders,
    currentFolder,
    breadcrumbs,
  });
}

// US-F1 : Création d'un nouveau dossier
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: "Authentification requise." }, { status: 401 });
  }

  let body: { name?: unknown; parentId?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Corps JSON attendu." }, { status: 400 });
  }

  const rawName = body.name;
  if (typeof rawName !== "string" || !rawName.trim()) {
    return Response.json({ error: "Le nom du dossier est requis." }, { status: 400 });
  }

  const trimmedName = rawName.trim();
  if (trimmedName.length > 100) {
    return Response.json(
      { error: "Le nom du dossier ne peut pas dépasser 100 caractères." },
      { status: 400 }
    );
  }

  if (/[/\\]/.test(trimmedName)) {
    return Response.json(
      { error: "Le nom du dossier ne peut pas contenir de barres obliques (/ ou \\)." },
      { status: 400 }
    );
  }

  let targetParentId: string | null = null;
  if (
    typeof body.parentId === "string" &&
    body.parentId !== "root" &&
    body.parentId.trim() !== ""
  ) {
    const parentFolder = await prisma.folder.findFirst({
      where: { id: body.parentId, ownerId: user.id },
      select: { id: true },
    });
    if (!parentFolder) {
      return Response.json({ error: "Dossier parent introuvable." }, { status: 404 });
    }
    targetParentId = parentFolder.id;
  }

  // Vérifier les doublons de nom au même niveau
  const existing = await prisma.folder.findFirst({
    where: {
      ownerId: user.id,
      parentId: targetParentId,
      name: trimmedName,
    },
  });

  if (existing) {
    return Response.json(
      { error: "Un dossier avec ce nom existe déjà à cet emplacement." },
      { status: 409 }
    );
  }

  const folder = await prisma.folder.create({
    data: {
      name: trimmedName,
      parentId: targetParentId,
      ownerId: user.id,
    },
    select: {
      id: true,
      name: true,
      parentId: true,
      createdAt: true,
    },
  });

  return Response.json(folder, { status: 201 });
}
