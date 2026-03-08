import { createAuthApi } from "@shared/api/endpoints/auth";
import type {
  LoginResponse,
  MeResponse,
  RegisterRequest,
  RegisterResponse,
  Role,
  UserStatus,
} from "@shared/api/endpoints/auth";
import { http } from "./http";

const api = createAuthApi(http);

export const login = api.login;
export const me = api.me;
export const register = api.register;
export const updateMyPhoto = api.updateMyPhoto;
export const logout = api.logout;

export type {
  LoginResponse,
  MeResponse,
  RegisterRequest,
  RegisterResponse,
  Role,
  UserStatus,
};


