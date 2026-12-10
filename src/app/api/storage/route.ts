import { getCurrentUser } from "@/lib/current-user";
import { getUserStorageInfo } from "@/lib/storage-quota";

// US-E3 : récupération de l'espace de stockage utilisé et du quota de l'utilisateur connecté.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: "Authentification requise." }, { status: 401 });
  }

  const info = await getUserStorageInfo(user.id);
  return Response.json(info);
}
