import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/current-user";
import { findAccessibleFile } from "@/lib/file-access";
import { streamStoredFile } from "@/lib/file-response";
import { prisma } from "@/lib/prisma";

// US-G2 : téléchargement ou ouverture d'une version spécifique d'un fichier.
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; versionId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return new NextResponse("Authentification requise", { status: 401 });
  }

  const { id: fileId, versionId } = await params;
  const file = await findAccessibleFile(fileId, user.id);
  if (!file) {
    return new NextResponse("Fichier introuvable", { status: 404 });
  }

  const versionRecord = await prisma.fileVersion.findFirst({
    where: { id: versionId, fileId },
    select: { name: true, mimeType: true, storagePath: true },
  });

  // Rétro-compatibilité pour les fichiers sans entrée FileVersion.
  const target =
    versionRecord ??
    (versionId === file.id
      ? { name: file.name, mimeType: file.mimeType, storagePath: file.storagePath }
      : null);

  if (!target) {
    return new NextResponse("Version introuvable", { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode") === "open" ? "open" : "download";

  return streamStoredFile(target, mode);
}
