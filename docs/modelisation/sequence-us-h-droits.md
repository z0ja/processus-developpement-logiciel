# Diagramme de séquence — US-H1 / US-H2 : gestion des droits sur les fichiers partagés

> **US-H1** : En tant que propriétaire d'un fichier, je peux définir qui peut le consulter (lecture seule) ou le modifier (lecture-écriture) afin de contrôler son édition.
>
> **US-H2** : En tant que propriétaire d'un fichier, je peux attribuer ou retirer des droits à un utilisateur donné sur ce fichier.

Chaque partage entre utilisateurs (US-C2, table `FileShare`) porte un droit, colonne `permission` :

| Droit | Valeur | Ouvrir / télécharger | Publier une nouvelle version | Repartager, liens, renommer, déplacer, supprimer |
|---|---|---|---|---|
| Lecture seule | `READ` (par défaut) | oui | non (`403`) | non |
| Lecture-écriture | `WRITE` | oui | oui | non |
| Propriétaire | — | oui | oui | oui |

Les partages créés avant US-H1 ont reçu `READ` par la migration `20261210082744_add_share_permission` : aucun destinataire n'a obtenu de droit d'écriture sans action du propriétaire.

---

## 1. Attribuer, changer ou retirer un droit (US-H2)

```mermaid
sequenceDiagram
    autonumber
    actor U as Propriétaire
    participant UI as ShareModal<br/>(UserShareSection)
    participant P as POST /api/files/:id/shares
    participant M as PATCH / DELETE<br/>/api/files/:id/shares/:recipientId
    participant CU as getCurrentUser()
    participant DB as PostgreSQL<br/>(Prisma)

    U->>UI: Saisit l'email et choisit « Lecture seule » ou « Lecture-écriture »
    UI->>P: POST { email, permission } (cookie session)
    P->>CU: getCurrentUser()
    CU-->>P: user ou null
    alt non authentifié
        P-->>UI: 401
    else email ou droit invalide (ni READ ni WRITE)
        P-->>UI: 400
    else fichier non possédé ou email inconnu
        P->>DB: File (id, ownerId = user.id) puis User (email)
        P-->>UI: 404
    else
        P->>DB: INSERT FileShare (fileId, recipientId, permission)
        alt déjà partagé (P2002)
            P-->>UI: 409
        else
            DB-->>P: partage créé
            P-->>UI: 201 { id, createdAt, permission, recipient }
            UI-->>U: Destinataire ajouté avec une liste déroulante de droit
        end
    end

    U->>UI: Change le droit du destinataire dans la liste
    UI->>M: PATCH { permission }
    M->>DB: UPDATE FileShare SET permission<br/>WHERE recipientId ET file.ownerId = user.id
    alt droit invalide
        M-->>UI: 400
    else aucune ligne modifiée (pas propriétaire ou partage inexistant)
        M-->>UI: 404 « Partage introuvable »
    else
        M-->>UI: 200 { recipientId, permission }
    end

    U->>UI: Clic sur « Retirer »
    UI->>M: DELETE
    M->>DB: DELETE FileShare WHERE recipientId ET file.ownerId = user.id
    M-->>UI: 200, ou 404 si partage introuvable
```

Le filtre `file.ownerId = user.id` est dans la requête d'écriture elle-même : un destinataire ne peut ni s'attribuer le droit d'écriture ni retirer un partage, et un tiers reçoit `404` sans savoir si le partage existe.

---

## 2. Modifier un fichier partagé (US-H1)

```mermaid
sequenceDiagram
    autonumber
    actor D as Destinataire (connecté)
    participant UI as SharedFileList<br/>+ TextEditorModal
    participant S as GET /api/shared
    participant V as POST /api/files/:id/versions
    participant FA as findEditableFile()
    participant Q as Quota (US-E3)
    participant DB as PostgreSQL<br/>(Prisma)
    participant FS as Disque serveur<br/>(uploads)

    D->>UI: Ouvre l'accueil
    UI->>S: GET /api/shared
    S->>DB: FileShare où recipientId = user.id (+ permission, version)
    S-->>UI: 200 [{ id, name, version, permission, ... }]
    UI-->>D: Badge du droit ; « Modifier » / « Remplacer » seulement si WRITE

    D->>UI: Modifie le texte puis « Enregistrer »
    UI->>V: POST multipart { file, baseVersion }
    V->>FA: findEditableFile(fileId, user.id)
    FA->>DB: File où id ET (ownerId = user.id<br/>OU partage WRITE pour user.id)
    alt aucun droit d'écriture
        V->>DB: FileShare READ pour user.id ?
        alt destinataire en lecture seule
            V-->>UI: 403 « Vous n'avez qu'un droit de lecture… »
        else ni propriétaire ni destinataire
            V-->>UI: 404 « Fichier introuvable »
        end
    else propriétaire ou destinataire WRITE
        alt baseVersion ≠ version courante
            V-->>UI: 409 « Le fichier a été modifié entre-temps »
        else
            V->>Q: Quota du propriétaire (file.ownerId)
            alt quota du propriétaire dépassé
                V-->>UI: 413 QUOTA_EXCEEDED
            else
                V->>FS: Enregistre le nouveau contenu
                V->>DB: Transaction : INSERT FileVersion (authorId = user.id)<br/>+ UPDATE File (version + 1)
                V-->>UI: 201 { id, name, version, ... }
                UI-->>D: « Enregistré — version N »
            end
        end
    end
```

---

## Principes

- **Moindre privilège par défaut** : sans choix explicite, un partage est en lecture seule.
- **Un seul point de contrôle pour l'écriture** : `findEditableFile()` (`src/lib/file-access.ts`) décide qui peut publier une version. Les routes de lecture (`open`, `download`) acceptent tout destinataire, quel que soit son droit.
- **Effet immédiat** : le droit est relu en base à chaque requête. Passer un destinataire en lecture seule bloque son prochain enregistrement, même si l'éditeur est déjà ouvert.
- **Traçabilité** : chaque version garde son auteur (`FileVersion.authorId`), ce qui servira à l'historique (US-G2).
- **Quota** : l'espace occupé par une version appartient au propriétaire du fichier ; c'est son quota qui est vérifié, pas celui du destinataire.

Code concerné :
- Modèle : [`prisma/schema.prisma`](../../prisma/schema.prisma) (enum `SharePermission`, modèle `FileShare`), migration `20261210082744_add_share_permission`
- Droits : [`src/lib/share-permission.ts`](../../src/lib/share-permission.ts), [`src/lib/file-access.ts`](../../src/lib/file-access.ts)
- API : [`src/app/api/files/[id]/shares/route.ts`](../../src/app/api/files/[id]/shares/route.ts), [`src/app/api/files/[id]/shares/[recipientId]/route.ts`](../../src/app/api/files/[id]/shares/[recipientId]/route.ts), [`src/app/api/files/[id]/versions/route.ts`](../../src/app/api/files/[id]/versions/route.ts), [`src/app/api/shared/route.ts`](../../src/app/api/shared/route.ts)
- Frontend : [`src/app/share-modal.tsx`](../../src/app/share-modal.tsx), [`src/app/shared-file-list.tsx`](../../src/app/shared-file-list.tsx), [`src/app/text-editor-modal.tsx`](../../src/app/text-editor-modal.tsx)
