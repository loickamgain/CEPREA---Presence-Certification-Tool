# Audit mobile (CEPREA)

## Périmètre et sources
- Backend FastAPI: `project/backend/app/route/*`
- Frontend web React: `project/frontend_web/src`
- Client partagé: `packages/shared/src/api/endpoints/*`

## Flux auth / rôle
- Login: `POST /api/auth/login` (form urlencoded `username` + `password`).
  - Réponse: `access_token`, `role`, `dashboard_path`, `matricule`, `email`, `status`.
- Stockage côté web: `packages/shared/src/auth/token` (localStorage). Le token est injecté dans Axios via `setAuthToken`.
- Source de vérité du rôle: `GET /api/auth/me` (le web resynchronise le rôle depuis `/me`).
  - Le JWT contient aussi `sub` (matricule) et `role`, mais le web s’appuie sur `/me`.
- Logout: `POST /api/auth/logout` (stateless). Le front supprime ensuite le token local.

## Endpoints réellement utilisés par le frontend web

### Auth
- `POST /api/auth/login`
- `POST /api/auth/register`
- `GET /api/auth/me`
- `PATCH /api/auth/me/photo`
- `POST /api/auth/logout`

### Messages (boîte de réception)
- `GET /api/messages`
- `GET /api/messages/unread-count`
- `POST /api/messages/{message_id}/read`

### Étudiant
- `GET /api/student/me`
- `PATCH /api/student/me`
- `GET /api/student/ues/available`
- `GET /api/student/ues/my`
- `POST /api/student/ues/enroll`
- `DELETE /api/student/ues/{ue_code}`
- `GET /api/student/sessions`
- `GET /api/student/sessions/presences`
- `POST /api/student/presences/checkin`
- `GET /api/student/justifications`
- `POST /api/student/justifications`
- `GET /api/student/stats`
- `GET /api/student/stats/by-ue`
- `GET /api/student/stats/by-ue/series`

### Professeur
- `GET /api/professor/me`
- `PATCH /api/professor/me`
- `GET /api/professor/ues`
- `GET /api/professor/ues/all`
- `POST /api/professor/ues/enroll`
- `DELETE /api/professor/ues/{ue_code}`
- `GET /api/professor/sessions`
- `POST /api/professor/sessions/{session_id}/session-code`
- `POST /api/professor/session-codes/{session_code_id}/revoke`
- `GET /api/professor/sessions/{session_id}/presences`
- `POST /api/professor/sessions/{session_id}/presences/manual`
- `PATCH /api/professor/presences/{presence_id}`
- `GET /api/professor/justifications`
- `POST /api/professor/justifications/{justif_id}/approve`
- `POST /api/professor/justifications/{justif_id}/reject`
- `GET /api/professor/stats/by-ue`
- `GET /api/professor/stats/by-ue/series`

### Secrétariat
- `GET /api/secretariat/ues`
- `GET /api/secretariat/ues/{code}`
- `POST /api/secretariat/ues`
- `PATCH /api/secretariat/ues/{code}`
- `DELETE /api/secretariat/ues/{code}`
- `POST /api/secretariat/student-ues`
- `POST /api/secretariat/teacher-ues`
- `POST /api/secretariat/sessions`
- `GET /api/secretariat/sessions`
- `GET /api/secretariat/sessions/count`
- `GET /api/secretariat/sessions/{session_id}`
- `PATCH /api/secretariat/sessions/{session_id}`
- `DELETE /api/secretariat/sessions/{session_id}`
- `GET /api/secretariat/presences`
- `POST /api/secretariat/reports/global`
- `POST /api/secretariat/reports/global/by-ue`
- `POST /api/secretariat/reports/global/by-bloc`
- `POST /api/secretariat/reports/global/by-professor`
- `POST /api/secretariat/reports/global/export/csv`
- `GET /api/secretariat/reports/history`
- `POST /api/secretariat/reports/student/{student_matricule}`
- `POST /api/secretariat/reports/student/{student_matricule}/by-ue`
- `POST /api/secretariat/reports/student/{student_matricule}/by-professor`
- `POST /api/secretariat/reports/student/{student_matricule}/by-bloc`
- `POST /api/secretariat/reports/student/{student_matricule}/export/csv`

### Admin
- `GET /api/admin/overview`
- `GET /api/admin/users`
- `GET /api/admin/users/{matricule}`
- `POST /api/admin/users`
- `PATCH /api/admin/users/{matricule}`
- `POST /api/admin/users/{matricule}/activate`
- `POST /api/admin/users/{matricule}/suspend`
- `POST /api/admin/users/{matricule}/refuse`
- `DELETE /api/admin/users/{matricule}`

## Mapping écran web -> endpoints utilisés

### Public
- `Login / Register`: `POST /auth/login`, `POST /auth/register`.
- `Home` (landing): aucun endpoint.

### Commun
- `Profil`: `GET /auth/me`, `PATCH /auth/me/photo`, `PATCH /student/me` (étudiant) ou `PATCH /professor/me` (professeur).
- `Boîte de réception`: `GET /messages`, `GET /messages/unread-count`, `POST /messages/{id}/read`.

### Étudiant
- `Dashboard`: `GET /student/ues/my`, `GET /student/sessions`, `GET /student/sessions/presences`.
- `Check-in`: `GET /student/sessions` (jour J), `POST /student/presences/checkin`.
- `Mes sessions`: `GET /student/sessions`.
- `Mes présences`: `GET /student/sessions/presences`.
- `Mes absences (justifications)`: `GET /student/justifications`, `POST /student/justifications`.
- `Les UE disponibles`: `GET /student/ues/available`, `POST /student/ues/enroll`.
- `Mes UE`: `GET /student/ues/my`, `DELETE /student/ues/{ue_code}`.
- `Inscription UE (par code)`: `POST /student/ues/enroll`.
- `Stats par UE`: `GET /student/stats/by-ue`, `GET /student/stats/by-ue/series`.

### Professeur
- `Dashboard`: `GET /professor/ues`, `GET /professor/sessions`.
- `Mes sessions`: `GET /professor/sessions`.
- `Session Code`: `POST /professor/sessions/{id}/session-code`, `POST /professor/session-codes/{id}/revoke`.
- `Présences par session`: `GET /professor/sessions/{id}/presences`.
- `Présence manuelle`: `GET /professor/sessions`, `POST /professor/sessions/{id}/presences/manual`.
- `Mise à jour présence`: `PATCH /professor/presences/{id}`.
- `Justifications`: `GET /professor/justifications`, `POST /professor/justifications/{id}/approve`, `POST /professor/justifications/{id}/reject`.
- `Mes UE`: `GET /professor/ues`, `DELETE /professor/ues/{ue_code}`.
- `Assignation UE`: `GET /professor/ues/all`, `GET /professor/ues`, `POST /professor/ues/enroll`.
- `Stats par UE`: `GET /professor/stats/by-ue`, `GET /professor/stats/by-ue/series`.

### Secrétariat
- `Dashboard`: `GET /secretariat/sessions/count`, `GET /secretariat/ues`.
- `UEs`: `GET /secretariat/ues`, `POST /secretariat/ues`, `PATCH /secretariat/ues/{code}`, `DELETE /secretariat/ues/{code}`.
- `Détail UE`: `GET /secretariat/ues/{code}`.
- `Inscrire étudiant à UE`: `POST /secretariat/student-ues`.
- `Assigner professeur à UE`: `POST /secretariat/teacher-ues`.
- `Sessions`: `GET /secretariat/sessions`, `POST /secretariat/sessions`.
- `Détail session`: `GET /secretariat/sessions/{id}`, `PATCH /secretariat/sessions/{id}`, `DELETE /secretariat/sessions/{id}`.
- `Présences`: `GET /secretariat/presences`.
- `Rapports`: `POST /secretariat/reports/*`, `GET /secretariat/reports/history` (voir endpoints listés).

### Admin
- `Vue d’ensemble`: `GET /admin/overview`.
- `Gestion utilisateurs`: `GET /admin/users`, `POST /admin/users`.
- `Détail utilisateur`: `GET /admin/users/{matricule}`.
- `Édition utilisateur`: `PATCH /admin/users/{matricule}`, `POST /admin/users/{matricule}/activate|suspend|refuse`, `DELETE /admin/users/{matricule}`.

## Points impossibles faute de route backend
- Aucun écran web consommant l’API ne pointe vers un endpoint manquant.
- Les actions « changer mot de passe » et « gérer sessions actives » sont désactivées côté web et ne disposent pas d’endpoint dédié.

## QR code (pertinence mobile)
- Le backend expose un SessionCode avec `qr_payload` (ID du SessionCode) via `POST /professor/sessions/{id}/session-code`.
- Le check-in étudiant accepte `session_code_id` via `POST /student/presences/checkin`.
- Un écran mobile de scan QR est donc techniquement possible sans créer de nouvel endpoint.
