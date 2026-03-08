# Lancer l'app mobile (CEPREA)

## Prérequis
- Node.js LTS
- Expo CLI (`npm i -g expo-cli` si nécessaire)
- Android Studio ou téléphone Android
- iOS nécessite un Mac (Xcode) sinon test via Expo Go

## Installation
```bash
cd project/frontend_mobile
npm install
```

## Configuration
```bash
cd project/frontend_mobile
copy .env.example .env
```
Renseigner `EXPO_PUBLIC_API_URL` dans `.env`.

## Lancement
```bash
npm run start
```

## Android
```bash
npm run android
```

## iOS (Mac)
```bash
npm run ios
```

## Test sur téléphone
- Installer Expo Go
- Scanner le QR code affiché dans le terminal
