import { prisma } from "@/lib/prisma";

// US-G1 / US-H1 : qui peut publier une nouvelle version d'un fichier ?
// Son propriétaire, ou un destinataire à qui il a donné le droit d'écriture.
// Un droit de lecture seule ne permet que de consulter le fichier (open / download).
export async function findEditableFile(fileId: string, userId: string) {
  return prisma.file.findFirst({
    where: {
      id: fileId,
      OR: [
        { ownerId: userId },
        { fileShares: { some: { recipientId: userId, permission: "WRITE" } } },
      ],
    },
  });
}

// US-G2 : qui peut consulter et télécharger l'historique d'un fichier ?
// Le propriétaire ou un utilisateur avec qui le fichier a été partagé.
export async function findAccessibleFile(fileId: string, userId: string) {
  return prisma.file.findFirst({
    where: {
      id: fileId,
      OR: [{ ownerId: userId }, { fileShares: { some: { recipientId: userId } } }],
    },
    include: {
      owner: { select: { id: true, email: true } },
    },
  });
}
