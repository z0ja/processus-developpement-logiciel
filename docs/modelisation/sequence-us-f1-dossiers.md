# Diagramme de séquence — US-F1 : organisation des fichiers en dossiers

> **US-F1** : En tant qu'utilisateur, je peux organiser mes fichiers en dossiers.

---

## 1. Création d'un dossier et navigation arborescente

L'utilisateur peut créer des dossiers à la racine ("Mon Drive") ou dans des dossiers existants. L'interface propose une navigation par fil d'Ariane (*breadcrumbs*) et liste les sous-dossiers et fichiers du niveau courant.

```mermaid
sequenceDiagram
    autonumber
    actor U as Utilisateur
    participant UI as FileList / Breadcrumbs<br/>(Client Web)
    participant RF as POST /api/folders<br/>(route.ts)
    participant GF as GET /api/folders?parentId=...<br/>(route.ts)
    participant CU as getCurrentUser()
    participant DB as PostgreSQL<br/>(Prisma)

    %% Création
    U->>UI: Clique « + Nouveau dossier » (saisie: "Projets")
    UI->>RF: POST /api/folders { name: "Projets", parentId: currentFolderId }
    RF->>CU: getCurrentUser()
    CU-->>RF: user
    RF->>DB: Vérifie doublon de nom au même niveau
    alt nom déjà existant
        RF-->>UI: 409 « Un dossier avec ce nom existe déjà à cet emplacement »
    else nom unique
        RF->>DB: INSERT Folder (name, parentId, ownerId)
        DB-->>RF: Folder créé
        RF-->>UI: 201 { id, name, parentId, ... }
    end

    %% Navigation
    U->>UI: Clique sur le dossier "Projets"
    UI->>GF: GET /api/folders?parentId=projetsId
    GF->>DB: Recherche enfants + calcul fil d'Ariane
    DB-->>GF: { folders, currentFolder, breadcrumbs }
    GF-->>UI: 200 { folders, breadcrumbs }
    UI-->>U: Affiche fil d'Ariane « 🏠 Mon Drive / 📁 Projets » et contenu
```

---

## 2. Déplacement d'un fichier vers un dossier

L'utilisateur peut déplacer n'importe lequel de ses fichiers vers un dossier spécifique ou le replacer à la racine via une fenêtre de sélection.

```mermaid
sequenceDiagram
    autonumber
    actor U as Utilisateur
    participant UI as MoveFileModal<br/>(Client Web)
    participant R as PATCH /api/files/:id<br/>(route.ts)
    participant CU as getCurrentUser()
    participant DB as PostgreSQL<br/>(Prisma)

    U->>UI: Clique « Déplacer » sur un fichier
    UI->>UI: Ouvre la modale listant les dossiers disponibles
    U->>UI: Sélectionne "Documents" et valide « Déplacer ici »
    UI->>R: PATCH /api/files/:id { folderId: "docId" }
    R->>CU: getCurrentUser()
    CU-->>R: user
    R->>DB: Vérifie propriété du fichier et du dossier cible
    alt dossier cible inexistant ou tiers
        R-->>UI: 404 « Dossier cible introuvable »
    else légitime
        R->>DB: UPDATE File SET folderId = "docId"
        DB-->>R: File mis à jour
        R-->>UI: 200 { id, name, folderId }
        UI-->>U: Actualise l'arborescence (fichier rangé)
    end
```

---

## 3. Suppression récursive d'un dossier et nettoyage disque

La suppression d'un dossier supprime en cascade ses sous-dossiers et fichiers dans PostgreSQL, tout en nettoyant au préalable les fichiers physiques sur disque.

```mermaid
sequenceDiagram
    autonumber
    actor U as Utilisateur
    participant UI as FileList<br/>(Client Web)
    participant R as DELETE /api/folders/:id<br/>(route.ts)
    participant DB as PostgreSQL<br/>(Prisma)
    participant FS as Disque (Storage)

    U->>UI: Clique sur l'icône poubelle d'un dossier
    UI-->>U: Demande de confirmation explicite
    U->>UI: Confirme la suppression
    UI->>R: DELETE /api/folders/:id
    R->>DB: Récupère récursivement tous les sous-dossiers et fichiers
    DB-->>R: Liste des fichiers à supprimer (storagePath)
    R->>FS: deleteStoredFile(storagePath) pour chaque fichier
    FS-->>R: Fichiers physiques effacés
    R->>DB: DELETE Folder (cascade subfolders, files, shares, links)
    DB-->>R: Suppression terminée
    R-->>UI: 200 { ok: true }
    UI-->>U: Actualisation de la vue
```

---

## Principes d'architecture

- **Hiérarchie récursive illimitée** : Le champ `parentId` auto-référencé sur `Folder` permet une profondeur de sous-dossiers sans restriction.
- **Anti-cycle lors des déplacements** : L'API empêche le déplacement d'un dossier dans lui-même ou dans l'un de ses descendants.
- **Nettoyage garanti** : Aucun blob orphelin sur disque en cas de suppression de dossier contenant des fichiers.
- **Indépendance des partages** : Déplacer un fichier d'un dossier à un autre préserve tous ses partages par lien et partages avec d'autres utilisateurs.

Code concerné :
- Modèle : [`prisma/schema.prisma`](../../prisma/schema.prisma)
- API dossiers : [`src/app/api/folders/route.ts`](../../src/app/api/folders/route.ts), [`src/app/api/folders/[id]/route.ts`](../../src/app/api/folders/[id]/route.ts)
- API déplacement : [`src/app/api/files/[id]/route.ts`](../../src/app/api/files/[id]/route.ts), [`src/app/api/files/route.ts`](../../src/app/api/files/route.ts)
- Frontend : [`src/app/file-list.tsx`](../../src/app/file-list.tsx), [`src/app/move-file-modal.tsx`](../../src/app/move-file-modal.tsx), [`src/app/upload-form.tsx`](../../src/app/upload-form.tsx), [`src/app/file-section.tsx`](../../src/app/file-section.tsx)
