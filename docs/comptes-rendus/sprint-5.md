# Sprint 5 — Compte rendu

- **Scrum Master :** Yanis LAFTIMI
- **Rédaction du compte rendu :** Ayoub ACHOUCKI (SCRUM-39)
- **Sprint Goal** (cf. [PLANIFICATION.md](../../PLANIFICATION.md) §7) : gestion des droits, historique des versions, tests + préparation de la démo finale.

## Ouverture du sprint (séance 5 avec le PO)

- **Présents :** Yanis LAFTIMI, Wanis GUERRAM, Evan HONORAT, Ayoub ACHOUCKI (4 membres de l'équipe) + PO
- **Revue du Sprint 4 :** US-B4, US-D3, US-B5, US-G1, US-E2 et US-F2 livrées ; US-E3 et US-F1 reportées au Sprint 5. Détail : voir [sprint-4.md](sprint-4.md).
- **Retours du PO :** satisfait du Sprint 4, aucune remarque sur les tâches du Sprint 5, aucune nouvelle demande ni contrainte.
- **Décisions :** Sprint Goal et contenu du Sprint 5 validés tels que présentés.

## Planning prévisionnel

Séance 5 : 8h30 – 11h30. Chaque membre dispose de 3h, réparties entre ses tâches selon leur difficulté, soit 12h au maximum pour l'équipe. Les tâches reportées du Sprint 4 comptent dans les 3h de leur responsable.

| Ticket | Tâche | Responsable | Temps alloué |
|---|---|---|---|
| SCRUM-25 | US-E3 — Quota de stockage (reportée du Sprint 4) | Evan | 1h |
| SCRUM-23 | US-E1 — Tests automatisés | Evan | 2h |
| SCRUM-26 | US-F1 — Organisation en dossiers (reportée du Sprint 4) | Ayoub | 2h |
| SCRUM-39 | Rapport du Sprint 5 | Ayoub | 1h |
| SCRUM-31 | US-G2 — Historique des modifications d'un fichier | Wanis | 3h |
| SCRUM-32 | US-H1 — Système de gestion des droits sur les fichiers | Yanis | 1h30 |
| SCRUM-33 | US-H2 — Attribuer des droits aux utilisateurs | Yanis | 1h30 |
| | **Total** | | **12h** |

## Déroulement du sprint

- **Organisation en dossiers (US-F1) :** l'utilisateur crée des dossiers, range ses fichiers dedans et les déplace d'un dossier à l'autre. Diagramme de séquence ajouté dans `docs/modelisation`. Fusionnée dans `main`.
- **Quota de stockage (US-E3) :** chaque utilisateur a un espace maximal ; l'upload et les nouvelles versions sont refusés au-delà, et une barre affiche l'espace utilisé. Fusionnée dans `main`.
- **Gestion des droits (US-H1 et US-H2) :** un fichier partagé l'est en lecture seule ou en lecture-écriture. Le propriétaire choisit le droit au moment du partage et peut le modifier ou le retirer ensuite ; un destinataire en écriture peut modifier ou remplacer le fichier. README et diagramme de séquence mis à jour. Fusionnées dans `main` par pull request (#7).
- **Tests automatisés (US-E1) :** tests de la validation des fichiers, du formatage des tailles et du quota de stockage (fonctions et routes). Ajoutés directement dans `main`.
- **Historique des versions (US-G2) :** une fenêtre affiche l'historique des versions d'un fichier, pour le propriétaire et pour les destinataires du partage, et chaque ancienne version peut être téléchargée. Ajoutée directement dans `main`, puis annulée et réappliquée par Wanis une quinzaine de minutes plus tard.
- **Intégration continue (SCRUM-41) :** un workflow GitHub Actions se lance à chaque push sur `main` : migrations Prisma sur une base PostgreSQL de test, vérification des types, ESLint, tests unitaires et build de production. Fusionné dans `main`, avec un correctif juste après pour générer les types Next.js avant la vérification des types.

## Planning réel

Temps reconstitué à partir de l'heure des commits pendant la séance, depuis 8h30, et de l'heure de passage à « Terminé » dans Jira : le travail sans commit n'y apparaît pas. Temps relevés jusqu'à 11h05.

| Ticket | Tâche | Responsable | Temps réel | Fin de sprint | Report |
|---|---|---|---|---|---|
| SCRUM-25 | US-E3 — Quota de stockage | Evan | 1h30 (avec trois mises à jour depuis `main`) | Terminée | — |
| SCRUM-23 | US-E1 — Tests automatisés | Evan | 0h15 | Terminée | — |
| SCRUM-26 | US-F1 — Organisation en dossiers | Ayoub | 1h (dont la fusion), puis environ 45 min à la faire tester par les autres et à régler leurs problèmes de base de données | Terminée | — |
| SCRUM-39 | Rapport du Sprint 5 | Ayoub | Rédigé pendant la séance | Terminé | — |
| SCRUM-41 | Intégration continue à chaque push sur `main` (ajoutée pendant le sprint) | Ayoub | 0h30, fusion et correctif compris | Terminée | — |
| SCRUM-31 | US-G2 — Historique des modifications | Wanis | 2h15 (annulation et réapplication comprises), dont du retard dû aux problèmes de base de données après US-F1 | Terminée | — |
| SCRUM-32 | US-H1 — Gestion des droits | Yanis | 1h15 pour H1 et H2 ensemble, puis 30 min de mise à jour depuis `main`, de documentation et de fusion | Terminée | — |
| SCRUM-33 | US-H2 — Attribuer des droits | Yanis | (compté avec US-H1) | Terminée | — |
| | **Total visible** | | **8h** | | |

## Évolutions du backlog

- **US-E3** et **US-F1**, reportées du Sprint 4, sont terminées.
- Toutes les US du Sprint 5 sont terminées : aucune tâche n'est reportée.
- **SCRUM-41** (intégration continue à chaque push sur `main`) ajoutée pendant le sprint, prise par Ayoub et terminée.
- Le Sprint 5 est le dernier sprint : la séance 6 est réservée à la démo finale, à la rétrospective globale et aux corrections mineures (voir [PLANIFICATION.md](../../PLANIFICATION.md)).

## Points d'attention de l'équipe

- **Base de données après US-F1 :** US-F1 change beaucoup de choses (nouvelle table de dossiers, routes et liste des fichiers). Ayoub a passé du temps à la faire tester aux autres et à régler leurs problèmes de base de données ; Wanis en particulier a pris du retard.
- **Migrations :** après récupération de `main`, chacun doit lancer `npm run db:migrate` (dossiers pour US-F1, quota pour US-E3, droits de partage pour US-H1).

## Revue du Sprint 5 avec le PO

- **Retours du PO :** aucune remarque, aucune nouvelle demande ni contrainte.

## Rétrospective du Sprint 5 (équipe)

**Ce qui a bien marché**

- Les deux tâches reportées du Sprint 4 (US-E3 et US-F1) sont terminées et fusionnées dans `main` dès la première moitié de la séance.
- Toutes les US du sprint sont terminées et dans `main` avant 10h45, sans tâche reportée.
- L'intégration continue, ajoutée pendant le sprint, vérifie maintenant chaque push sur `main` (types, lint, tests, build).
- US-H1 et US-H2 sont documentées (README, diagramme de séquence) et fusionnées par pull request.

**Ce qui peut être amélioré**

- US-E1 et US-G2 ont été ajoutées directement dans `main`, sans pull request relue.
- Les changements de base de données de US-F1 ont bloqué les autres un moment, surtout Wanis.
