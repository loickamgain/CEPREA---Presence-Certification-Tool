# Architecture mobile (CEPREA)

## Vue d’ensemble
L’application mobile est une app Expo React Native (TypeScript) basée sur `expo-router`.
Tout le code mobile est dans `project/frontend_mobile`.

## Structure du projet
- `project/frontend_mobile/src/app`: routes Expo Router.
- `project/frontend_mobile/src/components`: composants UI réutilisables (Button, Input, Card...).
- `project/frontend_mobile/src/hooks`: hooks utilitaires (`useAuth`, `useApi`).
- `project/frontend_mobile/src/services`: client API et token.
- `project/frontend_mobile/src/theme`: palette et espacements.
- `packages/shared`: client API commun au web et au mobile.

## Navigation
- `src/app/_layout.tsx`: racine, fournit `AuthProvider`.
- `src/app/(public)`: écrans publics (`index`, `login`, `register`).
- `src/app/(app)`: espace authentifié.
- `src/app/(app)/student`, `professor`, `secretariat`, `admin`: espaces par rôle.
- `RoleGate` applique la même logique de permissions que le web (mêmes rôles).

## Auth et tokens
- `packages/shared/src/api/client.ts`: client Axios partagé.
- `src/services/api.ts`: initialise le client avec `EXPO_PUBLIC_API_URL`.
- `packages/shared/src/auth/token.ts`: service de tokens commun.
- `src/services/token.ts`: stockage mobile via `expo-secure-store`.
- `src/hooks/useAuth.tsx`: logique de login/logout + synchronisation via `/auth/me`.

## Permissions (déduites)
- Le rôle courant provient de `/api/auth/me`.
- Les écrans sont protégés par `RoleGate` en reproduisant les gardes du web.
- Les actions disponibles sur mobile correspondent aux endpoints réellement utilisés par le web.

## Ajouter un écran
1. Identifier un endpoint existant dans le backend ET utilisé par le web.
2. Créer un fichier dans `src/app/(app)/<role>/<feature>.tsx`.
3. Appeler l’API via `src/services/api.ts` (client partagé).
4. Ajouter un accès depuis le dashboard du rôle.

## Config API
- `EXPO_PUBLIC_API_URL` dans `.env`.
- Exemple dans `project/frontend_mobile/.env.example`.

## QR Code
- L’écran `student/scan` utilise `expo-camera` et appelle `POST /student/presences/checkin`.
- L’accès est limité au rôle `ETUDIANT`.
