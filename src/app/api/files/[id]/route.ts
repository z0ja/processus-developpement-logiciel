import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

// US-F1 : Déplacement ou renommage d'un fichier
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: "Authentification requise." }, { status: 401 });
  }

  const { id } = await params;
  const file = await prisma.file.findFirst({
    where: { id, ownerId: user.id },
  });

  if (!file) {
    return Response.json({ error: "Fichier introuvable." }, { status: 404 });
  }

  let body: { folderId?: unknown; name?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Corps JSON attendu." }, { status: 400 });
  }

  const updateData: { folderId?: string | null; name?: string } = {};

  // Déplacement vers un dossier
  if ("folderId" in body) {
    const rawFolderId = body.folderId;
    if (rawFolderId === null || rawFolderId === "root" || rawFolderId === "") {
      updateData.folderId = null;
    } else if (typeof rawFolderId === "string") {
      const folder = await prisma.folder.findFirst({
        where: { id: rawFolderId, ownerId: user.id },
      });
      if (!folder) {
        return Response.json({ error: "Dossier cible introuvable." }, { status: 404 });
      }
      updateData.folderId = folder.id;
    }
  }

  // Renommage
  if ("name" in body && typeof body.name === "string" && body.name.trim()) {
    updateData.name = body.name.trim();
  }

  const updated = await prisma.file.update({
    where: { id: file.id },
    data: updateData,
    select: {
      id: true,
      name: true,
      folderId: true,
      folder: { select: { id: true, name: true } },
    },
  });

  return Response.json(updated);
}
