# Sprint 4 — Compte rendu

- **Scrum Master :** Yanis LAFTIMI
- **Rédaction du compte rendu :** Ayoub ACHOUCKI (SCRUM-38)
- **Sprint Goal** (cf. [PLANIFICATION.md](../../PLANIFICATION.md) §7) : durcissement du service (quotas, validation), dossiers, ouverture et modification de fichiers.

## Ouverture du sprint (séance 4 avec le PO)

- **Présents :** Yanis LAFTIMI, Wanis GUERRAM, Evan HONORAT, Ayoub ACHOUCKI (4 membres de l'équipe) + PO
- **Revue du Sprint 3 :** US-C2, US-D1 et US-D2 livrées ; US-B4 et US-D3 reportées au Sprint 4. Détail : voir [sprint-3.md](sprint-3.md).
- **Retours du PO :** satisfait du Sprint 3, aucune remarque sur les tâches du Sprint 4, aucune nouvelle demande ni contrainte.
- **Décisions :** Sprint Goal et contenu du Sprint 4 validés tels que présentés.

## Planning prévisionnel

Séance 4 : 14h30 – 17h30. Chaque membre dispose de 3h, réparties entre ses tâches selon leur difficulté, soit 12h au maximum pour l'équipe. Les tâches reportées du Sprint 3 comptent dans les 3h de leur responsable.

| Ticket | Tâche | Responsable | Temps alloué |
|---|---|---|---|
| SCRUM-16 | US-B4 — Supprimer un fichier (reportée du Sprint 3) | Evan | 0h30 |
| SCRUM-22 | US-D3 — Limiter le nombre de téléchargements d'un lien (reportée du Sprint 3) | Evan | 1h30 |
| SCRUM-25 | US-E3 — Quota de stockage | Evan | 1h |
| SCRUM-36 | US-B5 — Ouverture de fichier | Yanis | 1h |
| SCRUM-30 | US-G1 — Modifier un fichier | Yanis | 2h |
| SCRUM-24 | US-E2 — Validation des fichiers uploadés | Wanis | 3h |
| SCRUM-26 | US-F1 — Organisation en dossiers | Ayoub | 1h30 |
| SCRUM-40 | Fixer les fins de ligne du dépôt (`.gitattributes`) | Ayoub | 0h30 |
| SCRUM-38 | Rapport du Sprint 4 | Ayoub | 1h |
| | **Total** | | **12h** |

## Déroulement du sprint

- **Suppression (US-B4) :** le propriétaire supprime un de ses fichiers depuis la liste de l'accueil. Fusionnée dans `main`.
- **Ouverture de fichier (US-B5) :** un fichier peut être ouvert directement dans le navigateur, depuis la liste de ses fichiers, des fichiers partagés avec soi ou depuis un lien de partage. Fusionnée dans `main`.
- **Modification de fichier (US-G1) :** le propriétaire publie une nouvelle version d'un fichier, avec un éditeur intégré pour les fichiers texte. Le fichier garde ses liens et partages, et l'ancienne version est conservée pour l'historique (US-G2). Fusionnée dans `main`.
- **Validation des fichiers (US-E2) :** taille maximale et types autorisés vérifiés à l'upload. Fusionnée dans `main`.
- **Recherche par nom (US-F2) :** avancée depuis le Sprint 5, recherche dans ses fichiers et dans les fichiers partagés. Fusionnée dans `main`.
- **Limite de téléchargements (US-D3) :** nombre maximal de téléchargements sur un lien de partage. Fusionnée dans `main` par Yanis (pull request #6), juste après la fin de la séance.
- **Fins de ligne :** un fichier `.gitattributes` impose des fins de ligne LF sur tout le dépôt, et les fichiers convertis en CRLF lors d'une fusion du Sprint 3 ont été remis en LF.
- **Planification :** le projet passe à 6 séances, soit 5 sprints et une séance finale (voir [PLANIFICATION.md](../../PLANIFICATION.md)).

## Planning réel

Temps reconstitué à partir de l'heure des commits pendant la séance (et de l'heure de passage à « Terminé » dans Jira pour le rapport du Sprint 3) : le travail sans commit n'y apparaît pas. L'horloge du poste de Wanis retardait d'environ 1h (sa dernière fusion porte une heure antérieure à celle du commit qu'elle intègre) : ses temps sont calculés sur ses propres heures, à partir de 13h35 sur son poste.

| Ticket | Tâche | Responsable | Temps réel | Fin de sprint | Report |
|---|---|---|---|---|---|
| SCRUM-16 | US-B4 — Supprimer un fichier | Evan | 1h | Terminée | — |
| SCRUM-22 | US-D3 — Limiter le nombre de téléchargements | Evan | 1h15, puis 45 min de problèmes de fusion | Terminée | — |
| SCRUM-25 | US-E3 — Quota de stockage | Evan | Aucun commit | Non commencée | Sprint 5 |
| SCRUM-36 | US-B5 — Ouverture de fichier | Yanis | 1h45 | Terminée | — |
| SCRUM-30 | US-G1 — Modifier un fichier | Yanis | 0h30 | Terminée | — |
| SCRUM-24 | US-E2 — Validation des fichiers uploadés | Wanis | 1h30 | Terminée | — |
| SCRUM-27 | US-F2 — Recherche de fichiers (avancée du Sprint 5) | Wanis | 1h15, puis 30 min de fusions (terminées après 17h45) | Terminée | — |
| SCRUM-26 | US-F1 — Organisation en dossiers | Ayoub | Commencée tard (problèmes de base de données), sans commit | Presque terminée, non commitée | Sprint 5 |
| SCRUM-37 | Rapport du Sprint 3 | Ayoub | 1h45 | Terminé | — |
| SCRUM-40 | Fixer les fins de ligne du dépôt | Ayoub | 1h | Terminée | — |
| SCRUM-38 | Rapport du Sprint 4 | Ayoub | Rédigé pendant la séance, fini après | Terminé | — |
| | **Total visible** | | **11h15** | | |

## Évolutions du backlog

- **6 séances au lieu de 5 :** un Sprint 5 est ajouté avant la séance finale, avec US-E1 (tests automatisés), US-F2 (recherche), US-G2 (historique des versions), US-H1 et US-H2 (gestion des droits).
- **US-F2** (recherche) avancée du Sprint 5 au Sprint 4 et livrée.
- **US-E3** (non commencée) et **US-F1** (presque terminée, non commitée) sont reportées au Sprint 5.

## Points d'attention de l'équipe

- **Problèmes de fusion :** plusieurs membres ont perdu du temps sur les fusions en fin de séance.
  - Wanis a fusionné US-E2 et US-F2 directement dans `main`, avec des conflits sur la liste des fichiers ; il a terminé après 17h45.
  - Evan a eu des problèmes de fusion sur US-D3 ; sa branche a finalement été fusionnée par Yanis via une pull request vers 17h45, après la fin de la séance.
- **Base de données :** Ayoub a eu des problèmes avec la base de données, ce qui a retardé le début de US-F1. La tâche est presque terminée mais pas commitée ; elle sera finie au Sprint 5.
- **Migrations :** après récupération de `main`, chacun doit lancer `npm run db:migrate` (table de versions de fichiers pour US-G1, limite de téléchargements pour US-D3).
- **Fins de ligne :** après récupération de `main`, si des fichiers apparaissent modifiés sans raison, lancer `git add --renormalize .`.

## Rétrospective du Sprint 4 (équipe)

**Ce qui a bien marché**

- Les deux tâches reportées du Sprint 3 (US-B4 et US-D3) sont terminées.
- Yanis a livré deux US (ouverture et modification de fichiers) dans la séance, par pull request.
- US-E2 est livrée, et US-F2 a été avancée depuis le Sprint 5 et livrée.
- Toutes les US commitées pendant la séance sont fusionnées dans `main`.

**Ce qui peut être amélioré**

- Les fusions se sont faites en toute fin de séance, avec des conflits, et la dernière a eu lieu environ 15 minutes après la fin.
- US-E2 et US-F2 ont été fusionnées sans pull request relue.
- US-E3 n'a pas été commencée, et US-F1 n'a pas été commitée à cause d'un démarrage retardé par des problèmes de base de données.
