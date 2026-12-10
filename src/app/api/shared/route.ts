import { getCurrentUser } from "@/lib/current-user";
import { prisma } from "@/lib/prisma";

// US-C2 / US-C3 : Fichiers que d'autres utilisateurs ont partagés avec l'utilisateur connecté.
// US-H1 : chaque fichier indique le droit reçu, et sa version courante pour l'éditeur.
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: "Authentification requise." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() ?? "";

  const shares = await prisma.fileShare.findMany({
    where: {
      recipientId: user.id,
      ...(query ? { file: { name: { contains: query, mode: "insensitive" } } } : {}),
    },
    orderBy: { createdAt: "desc" },
    select: {
      createdAt: true,
      permission: true,
      file: {
        select: {
          id: true,
          name: true,
          mimeType: true,
          size: true,
          createdAt: true,
          updatedAt: true,
          version: true,
          owner: { select: { email: true } },
        },
      },
    },
  });

  return Response.json(
    shares.map(({ createdAt, permission, file: { owner, ...file } }) => ({
      ...file,
      ownerEmail: owner.email,
      sharedAt: createdAt,
      permission,
    }))
  );
}
