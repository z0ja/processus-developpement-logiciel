import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";
import { isSharePermission } from "@/lib/share-permission";

type Params = { params: Promise<{ id: string; recipientId: string }> };

// US-H2 : Changer le droit d'un destinataire (`{ "permission": "READ" | "WRITE" }`).
export async function PATCH(request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: "Authentification requise." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Requête invalide : corps JSON attendu." }, { status: 400 });
  }

  const permission = (body as { permission?: unknown } | null)?.permission;
  if (!isSharePermission(permission)) {
    return Response.json(
      { error: "Droit invalide : « READ » (lecture seule) ou « WRITE » (lecture-écriture) attendu." },
      { status: 400 }
    );
  }

  const { id: fileId, recipientId } = await params;

  // Même garde que pour le retrait : seul le propriétaire du fichier peut changer un droit.
  const { count } = await prisma.fileShare.updateMany({
    where: { recipientId, file: { id: fileId, ownerId: user.id } },
    data: { permission },
  });

  if (count === 0) {
    return Response.json({ error: "Partage introuvable." }, { status: 404 });
  }

  return Response.json({ recipientId, permission });
}

// US-C2 / US-H2 : Retirer l'accès d'un destinataire à un fichier partagé.
export async function DELETE(_request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: "Authentification requise." }, { status: 401 });
  }

  const { id: fileId, recipientId } = await params;

  // Le filtre sur le propriétaire garantit qu'un tiers ne peut pas retirer un partage.
  const { count } = await prisma.fileShare.deleteMany({
    where: { recipientId, file: { id: fileId, ownerId: user.id } },
  });

  if (count === 0) {
    return Response.json({ error: "Partage introuvable." }, { status: 404 });
  }

  return Response.json({ message: "Partage retiré avec succès." });
}
