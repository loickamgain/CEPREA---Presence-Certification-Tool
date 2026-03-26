# CEPREA Mobile (React Native + Expo)

## Installation

1. Aller dans `project/frontend_mobile`.
2. Installer les dépendances :

```bash
npm install
```

## Lancement en développement

```bash
npm run start
```

- Android : `npm run android`
- iOS : `npm run ios`

### Expo Go (QR Code)

Expo affiche un QR code dans le terminal. Ouvrez **Expo Go** sur le téléphone, puis scannez le QR code pour lancer l’application.
Si vous passez par Docker sur un téléphone réel, définissez aussi `EXPO_PUBLIC_API_BASE_URL` avec l'IP LAN de votre machine pour que l'application puisse joindre l'API.

## Configuration API

La base URL est lue via `EXPO_PUBLIC_API_BASE_URL`.
Si la variable n'est pas définie, l'app tente d'inférer l'IP LAN d'Expo (utile sur téléphone réel), puis retombe sur `http://localhost:8000/api`.

Exemples courants :
- iOS Simulator : `http://localhost:8000/api`
- Android Emulator : `http://10.0.2.2:8000/api`
- Téléphone réel : `http://<IP_DE_VOTRE_MACHINE>:8000/api`

Vous pouvez définir la variable dans un fichier `.env` ou dans l'environnement du shell :

```bash
EXPO_PUBLIC_API_BASE_URL=http://localhost:8000/api
```

Exemple PowerShell (Windows) pour téléphone réel :

```powershell
$env:EXPO_PUBLIC_API_BASE_URL="http://<IP_DE_VOTRE_MACHINE>:8000/api"
npx expo start -c
```

Exemple PowerShell (Windows) avec Docker depuis `project/` :

```powershell
$env:EXPO_PUBLIC_API_BASE_URL="http://<IP_DE_VOTRE_MACHINE>:8000/api"
docker compose up frontend_mobile
```

## Architecture

`src/` est structuré comme suit :
- `navigation/` : stacks + tabs + guards par rôle
- `screens/` : écrans par domaine (auth, dashboards, étudiant, professeur, secrétariat, admin)
- `components/` : UI réutilisable
- `services/` : appels API (axios)
- `hooks/` : hooks d'accès API et auth
- `context/` : `AuthContext`
- `theme/` : design tokens
- `utils/` : assert + helpers
- `types/` : types alignés backend

## Scan QR (ETUDIANT uniquement)

L'écran de scan est disponible uniquement pour le rôle ETUDIANT. Si un autre rôle tente d'y accéder, un message d'erreur est affiché.

Le scan envoie le contenu du QR code vers l'endpoint :

```
POST /api/student/presences/checkin
```

## Builds installables (Expo + EAS)

### Android (APK/AAB)

```bash
npm run build:android
```

Par défaut, EAS demandera un keystore. Suivez les instructions EAS ou fournissez votre keystore existant.

### iOS (Archive)

```bash
npm run build:ios
```

Un compte Apple Developer est requis pour générer un build iOS installable.

## Ressources graphiques

Les icônes et le splashscreen sont configurés dans `app.config.ts` et utilisent les fichiers `assets/`.

## Remarques

- Les rôles sont strictement alignés avec le backend : `ETUDIANT`, `PROFESSEUR`, `SECRETARIAT`, `ADMIN`.
- Toutes les requêtes utilisent `axios` et le token est stocké via `AsyncStorage`.
