# CEPREA Mobile

## Installation
```bash
cd project/frontend_mobile
npm install
```

## Configuration
```bash
cp .env.example .env
```
Renseigner `EXPO_PUBLIC_API_URL` (ex: `http://localhost:8000/api`).

## Lancement
```bash
npm run start
```

## Architecture (résumé)
- Expo Router avec groupes `(auth)` et `(app)`.
- `AuthProvider` + `SecureStore` pour la session.
- API mutualisée via `packages/shared`.
- UI basée sur `src/components` + `src/theme`.
- L’onglet scan QR est réservé aux étudiants.

## Bonnes pratiques
- Centraliser les appels API via `packages/shared`.
- Garder les écrans "fins" (logique métier dans `services`).
- Utiliser `normalizeApiError` pour afficher des erreurs homogènes.
- Préférer des composants réutilisables (`Button`, `Card`, `Field`).

## Build production (EAS)
1. Installer EAS CLI:
```bash
npm install -g eas-cli
```
2. Configurer EAS:
```bash
cd project/frontend_mobile
eas build:configure
```
3. Build Android / iOS:
```bash
eas build --platform android
eas build --platform ios
```
