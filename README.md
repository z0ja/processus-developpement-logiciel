# Service de partage de fichiers — Processus de développement logiciel

Projet de TP (M1, 2026-2027) mené en **Scrum** sur 5 sprints : un service web de partage de fichiers développé from scratch (comptes, upload/download, partage par lien ou entre utilisateurs, contrôle d'accès).

- **Planification, backlog, rôles, DoR/DoD :** [PLANIFICATION.md](PLANIFICATION.md)
- **Décisions d'architecture (ADR) :** [docs/decisions/](docs/decisions/)
- **Comptes-rendus de sprint :** [docs/comptes-rendus/](docs/comptes-rendus/)
- **Export du backlog (import Jira) :** [docs/backlog/jira-import.csv](docs/backlog/jira-import.csv)

## Stack

Next.js (App Router, frontend + API routes) · TypeScript · PostgreSQL via Prisma · Tailwind CSS — voir [ADR-001](docs/decisions/adr-001-stack-technique.md).

## Démarrage

Prérequis : Node.js ≥ 20, PostgreSQL (local ou via Docker).

```bash
npm install                 # installe les dépendances et génère le client Prisma
cp .env.example .env        # puis adapter DATABASE_URL si besoin
docker compose up -d db     # (optionnel) lance PostgreSQL en local
npm run db:migrate          # applique les migrations
npm run dev                 # http://localhost:3000
```

| Script | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` / `npm start` | Build et lancement en production |
| `npm run lint` | ESLint |
| `npm run db:migrate` | Crée/applique une migration Prisma (`-- --name <nom>`) |
| `npm run db:deploy` | Applique les migrations existantes sans en créer (serveur de déploiement) |
| `npm run db:studio` | Interface d'exploration de la base |

## API

| Méthode | Route | US | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | US-A1 | Création de compte (`application/json`, champs `email`, `password`, optionnel `confirmPassword`). Réponses : `201` + utilisateur créé, `400` si champs invalides, `409` si email déjà existant. |
| `POST` | `/api/auth/login` | US-A2 | Connexion (`application/json`, champs `email`, `password`). Réponses : `200` + utilisateur et cookie de session `session` (`HttpOnly`, 7 jours), `400` si champs manquants, `401` si identifiants incorrects. |
| `POST` | `/api/auth/logout` | US-A2 | Déconnexion : supprime la session en base et le cookie. Réponse : `200` (même sans session ouverte). |
| `POST` | `/api/files` | US-B1 / US-E2 | Upload d'un fichier (`multipart/form-data`, champ `file`, max 10 Mo, extensions/types autorisés). Réponses : `201` + métadonnées, `400` si vide/invalide, `401` si non authentifié, `413` si > 10 Mo, `415` si type non autorisé. |
| `GET` | `/api/files` | US-B2 / US-F2 | Liste et recherche (`?q=`) des fichiers de l'utilisateur connecté, état de leurs liens de partage (`hasPassword`) et nombre de destinataires (`_count.fileShares`). |
| `GET` | `/api/files/[id]/download` | US-B3 / US-C2 | Téléchargement d'un fichier par son propriétaire **ou par un utilisateur avec qui il est partagé**, quel que soit son droit (`401` si non connecté, `404` sinon). |
| `POST` | `/api/files/[id]/versions` | US-G1 / US-H1 / US-E3 | Publie une nouvelle version (`multipart/form-data`, champ `file`, `baseVersion` optionnel). Autorisé au propriétaire **et aux destinataires en lecture-écriture**. Réponses : `201`, `403` si destinataire en lecture seule, `404` si fichier inaccessible, `409` si le fichier a changé depuis `baseVersion`, `413` si le quota **du propriétaire** est dépassé. |
| `POST` | `/api/files/[id]/share` | US-C1 / US-D2 | Génère ou récupère le lien de partage d'un fichier (corps JSON optionnel `{ "password" }`). |
| `PATCH` | `/api/files/[id]/share` | US-D2 | Définit, modifie ou retire (`{ "password": null }`) le mot de passe d'un lien de partage existant. |
| `DELETE` | `/api/files/[id]/share` | US-C1 | Révoque le lien de partage d'un fichier. |
| `GET` | `/api/files/[id]/shares` | US-C2 / US-H2 | Liste des utilisateurs avec qui le fichier est partagé (propriétaire uniquement) : `200` + `[{ id, createdAt, permission, recipient: { id, email } }]`, `404` si fichier introuvable ou non possédé. |
| `POST` | `/api/files/[id]/shares` | US-C2 / US-H2 | Partage le fichier avec un utilisateur du service (`{ "email", "permission" }`, email insensible à la casse, `permission` = `READ` (défaut) ou `WRITE`) : `201`, `400` si email ou droit invalide, ou email égal au sien, `404` si fichier non possédé ou aucun utilisateur avec cet email, `409` si déjà partagé avec lui. |
| `PATCH` | `/api/files/[id]/shares/[recipientId]` | US-H2 | Change le droit d'un destinataire (`{ "permission": "READ" \| "WRITE" }`, propriétaire uniquement) : `200` + `{ recipientId, permission }`, `400` si droit invalide, `404` si partage introuvable. |
| `DELETE` | `/api/files/[id]/shares/[recipientId]` | US-C2 / US-H2 | Retire l'accès d'un destinataire (propriétaire uniquement, `404` si partage introuvable). |
| `GET` | `/api/shared` | US-C2 / US-C3 / US-H1 | Fichiers partagés avec l'utilisateur connecté : `[{ id, name, mimeType, size, createdAt, updatedAt, version, ownerEmail, sharedAt, permission }]`. |
| `GET` | `/api/share/[token]` | US-C3 / US-D2 | Métadonnées publiques d'un lien partagé (`401` si protégé par mot de passe et non déverrouillé). |
| `POST` | `/api/share/[token]` | US-D2 | Vérifie le mot de passe (`{ "password" }`) et pose un cookie `HttpOnly` de déverrouillage (`401` si incorrect). |
| `GET` | `/api/share/[token]/download` | US-C3 / US-D2 | Téléchargement du fichier partagé (`401` si protégé par mot de passe et non déverrouillé, `410` si expiré). |

```bash
# Inscription (US-A1)
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@exemple.fr","password":"MotDePasseSecret123"}'

# Connexion (US-A2) — le cookie de session est enregistré dans cookies.txt
curl -c cookies.txt -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@exemple.fr","password":"MotDePasseSecret123"}'

# Upload d'un fichier (US-B1) — nécessite d'être connecté
curl -b cookies.txt -F "file=@mon-fichier.pdf" http://localhost:3000/api/files

# Partage avec un autre utilisateur du service (US-C2)
curl -b cookies.txt -X POST http://localhost:3000/api/files/<id>/shares \
  -H "Content-Type: application/json" \
  -d '{"email":"bob@exemple.fr","permission":"READ"}'

# Donner le droit d'écriture à ce destinataire (US-H2)
curl -b cookies.txt -X PATCH http://localhost:3000/api/files/<id>/shares/<recipientId> \
  -H "Content-Type: application/json" \
  -d '{"permission":"WRITE"}'

# Fichiers partagés avec moi, avec le droit reçu (US-C2 / US-H1)
curl -b cookies.txt http://localhost:3000/api/shared

# Déconnexion (US-A2)
curl -b cookies.txt -X POST http://localhost:3000/api/auth/logout
```

Les fichiers sont stockés dans `UPLOAD_DIR` sous un nom aléatoire ; le nom d'origine, le type MIME et la taille sont enregistrés en base (table `File`).

Le partage entre utilisateurs (US-C2) est stocké dans la table `FileShare` (un couple fichier/destinataire unique). Il ne crée pas de lien public : le destinataire accède au fichier depuis son compte, dans la section « Fichiers partagés avec moi » de l'accueil. Le propriétaire peut retirer l'accès à tout moment depuis la fenêtre « Partager ».

Chaque partage porte un droit (US-H1 / US-H2, colonne `FileShare.permission`) : **lecture seule** (`READ`, par défaut) pour ouvrir et télécharger, ou **lecture-écriture** (`WRITE`) pour publier aussi de nouvelles versions (éditeur intégré ou upload). Le propriétaire choisit le droit au partage et le change ensuite depuis la fenêtre « Partager ». Repartager, gérer les liens publics, renommer, déplacer et supprimer le fichier restent réservés au propriétaire. Une version publiée par un destinataire est comptée dans le quota du propriétaire (US-E3). Le contrôle d'écriture est centralisé dans `findEditableFile()` (`src/lib/file-access.ts`). Détails : [diagramme de séquence US-H1 / US-H2](docs/modelisation/sequence-us-h-droits.md).

Les sessions sont stockées en base (table `Session`) : le cookie contient un jeton aléatoire, la base n'en conserve que l'empreinte SHA-256. Les routes protégées récupèrent l'utilisateur connecté via `getCurrentUser()` (`src/lib/current-user.ts`) et répondent `401` s'il n'y en a pas.

## Déploiement sur le serveur pedago

L'instance déployée sur `pedago.univ-avignon.fr` est l'environnement commun de l'équipe et du PO : une seule base et un seul dossier de fichiers. Chacun garde sa base locale pour développer.

- **Base :** PostgreSQL du serveur, base commune `etd`. Les tables sont créées dans le **schéma personnel** du compte qui déploie (`uapv…`), pas dans `public` (partagé entre tous les étudiants). La connexion passe par le socket local, sans mot de passe : elle ne fonctionne que depuis le serveur.
- **Fichiers :** dossier `UPLOAD_DIR` sur le serveur.

Sur le serveur (Node.js ≥ 20), dans le dossier du projet :

```bash
cp .env.example .env    # puis activer la ligne DATABASE_URL « serveur pedago » en remplaçant <login>
npm ci
npm run db:deploy       # applique les migrations dans le schéma personnel
npm run build
npm start -- -p <port>
```

Après chaque merge sur `main`, depuis le dossier du projet sur le serveur :

```bash
./scripts/deploy-pedago.sh            # port 3333 par défaut, ou PORT=<port> ./scripts/deploy-pedago.sh
```

Le script arrête l'app, fait `git pull`, lance `npm ci` uniquement si les dépendances ont changé, applique les migrations (`db:deploy`), rebuild puis relance l'app en arrière-plan (logs dans `app.log`) et vérifie qu'elle répond. L'app est arrêtée **avant** `npm ci` : sur le home NFS, un processus Next encore actif verrouille `node_modules` (erreurs `ENOTEMPTY` / `EBUSY`).

> `npm run db:migrate` (création de migrations) reste réservé au développement local : il a besoin de créer une base temporaire, ce que le serveur n'autorise pas.

## Structure

```
prisma/schema.prisma      # modèle de données (User, Session, File, ShareLink, FileShare)
src/app/                  # pages et routes API (Next.js App Router)
src/lib/prisma.ts         # client Prisma partagé
src/lib/storage.ts        # stockage des fichiers sur disque
src/lib/session.ts        # sessions de connexion (cookie + table Session)
src/lib/current-user.ts   # utilisateur connecté (lu depuis la session)
docs/                     # ADR, comptes-rendus, backlog
```

## Contribution

- Une branche par user story (`feat/US-B1-upload`, `fix/...`), fusion via **pull request relue par au moins un autre membre** (cf. Definition of Done).
- Référencer l'US dans le titre de PR et les commits (ex. `US-A1: formulaire d'inscription`).
- Toute évolution du schéma passe par une migration Prisma versionnée ; toute décision technique structurante par un nouvel ADR.
