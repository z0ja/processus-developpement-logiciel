// US-H1 / US-H2 : droits d'un destinataire sur un fichier partagé.
// Module sans dépendance serveur : utilisé par les routes API et par l'interface.
// Les valeurs correspondent à l'enum Prisma `SharePermission`.

export const SHARE_PERMISSIONS = ["READ", "WRITE"] as const;

export type SharePermission = (typeof SHARE_PERMISSIONS)[number];

export const SHARE_PERMISSION_LABELS: Record<SharePermission, string> = {
  READ: "Lecture seule",
  WRITE: "Lecture-écriture",
};

export function isSharePermission(value: unknown): value is SharePermission {
  return typeof value === "string" && (SHARE_PERMISSIONS as readonly string[]).includes(value);
}
