import type { ExpoConfig } from "expo/config";

const APP_NAME = "CEPREA";
const SLUG = "ceprea-mobile";
const VERSION = "1.0.0";

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();

const config: ExpoConfig = {
  name: APP_NAME,
  slug: SLUG,
  scheme: "ceprea",
  version: VERSION,
  orientation: "portrait",
  icon: "./assets/icon.png",

  plugins: [
    "expo-font",
    "@react-native-community/datetimepicker"
  ],

  splash: {
    image: "./assets/splash.png",
    resizeMode: "contain",
    backgroundColor: "#f4f7fb"
  },

  assetBundlePatterns: ["**/*"],

  ios: {
    supportsTablet: true,
    bundleIdentifier: "be.unamur.ceprea"
  },

  android: {
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: "#f4f7fb"
    },
    package: "be.unamur.ceprea"
  },

  extra: {
    apiBaseUrl: API_BASE_URL,
    env: process.env.APP_ENV ?? "dev"
  }
};

export default config;
