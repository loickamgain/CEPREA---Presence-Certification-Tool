import axios from "axios";
import { Platform } from "react-native";

const defaultAndroidEmu = "http://10.0.2.2:8000/api";
const defaultLocal = "http://localhost:8000/api";

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL ??
  (Platform.OS === "android" ? defaultAndroidEmu : defaultLocal);

export const http = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

export function setAuthToken(token?: string | null) {
  if (token) http.defaults.headers.common.Authorization = `Bearer ${token}`;
  else delete http.defaults.headers.common.Authorization;
}
