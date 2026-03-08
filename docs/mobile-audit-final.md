# Audit final Web vs Mobile (CEPREA)

## Statut global
- Fonctionnalités couvertes côté mobile : OUI.
- Écarts restants : uniquement UI/UX (pas de datatables/graphes, filtres simplifiés).

## Mapping Web → Mobile

### Public
- Web: Home / Login / Register
- Mobile: `/(public)/index`, `/(public)/login`, `/(public)/register`

### Commun
- Web: Profil, Inbox
- Mobile: `/(app)/common/profile`, `/(app)/common/inbox`

### Étudiant
- Web: Dashboard, UEs, Sessions, Présences, Check-in, Justifications, Stats par UE + séries
- Mobile: `/(app)/student/index`, `ues-available`, `ues-my`, `ues-enroll`, `sessions`, `presences`, `checkin`, `justifications`, `stats`
- Mobile: Scan QR (endpoint existant) `/(app)/student/scan`

### Professeur
- Web: Dashboard, UEs, Assignation UE, Sessions, Session code, Présences par session, Présence manuelle, Justifications, Stats par UE + séries
- Mobile: `/(app)/professor/index`, `ues`, `ues-enroll`, `sessions`, `session-code/[sessionId]`, `session-presences/[sessionId]`, `manual-presence`, `justifications`, `stats`, `presence-update/[presenceId]`

### Secrétariat
- Web: UEs (CRUD), Sessions (CRUD), Présences, Rapports (global + par UE/bloc/prof + étudiant), Export CSV
- Mobile: `/(app)/secretariat/ues`, `/(app)/secretariat/ues/[ueCode]`, `/(app)/secretariat/sessions`, `/(app)/secretariat/sessions/[sessionId]`, `/(app)/secretariat/presences`, `/(app)/secretariat/reports`

### Admin
- Web: Overview, Users (filtres, création, détail, actions)
- Mobile: `/(app)/admin/overview`, `/(app)/admin/users`, `/(app)/admin/users/[matricule]`

## Écarts restants (non bloquants)
- Les tableaux/graphes du web sont remplacés par des listes (mobile simplifié).
- Les filtres sont des champs texte (pas de selects/datepicker natifs).
- Photo de profil mobile: champ URL/data URL (pas de sélecteur d’image intégré).

## Conclusion
Le mobile couvre les mêmes endpoints et actions que le web. Les écarts sont uniquement visuels ou ergonomiques.
