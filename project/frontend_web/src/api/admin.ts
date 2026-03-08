import { createAdminApi } from "@shared/api/endpoints/admin";
import type {
  AdminCreateUserRequest,
  AdminOverviewStats,
  AdminUpdateUserRequest,
  UserOut,
} from "@shared/api/endpoints/admin";
import { http } from "./http";

const api = createAdminApi(http);

export const adminGetOverview = api.adminGetOverview;
export const adminListUsers = api.adminListUsers;
export const adminGetUser = api.adminGetUser;
export const adminCreateUser = api.adminCreateUser;
export const adminUpdateUser = api.adminUpdateUser;
export const adminActivateUser = api.adminActivateUser;
export const adminSuspendUser = api.adminSuspendUser;
export const adminRefuseUser = api.adminRefuseUser;
export const adminDeleteUser = api.adminDeleteUser;

export type {
  AdminCreateUserRequest,
  AdminOverviewStats,
  AdminUpdateUserRequest,
  UserOut,
};



