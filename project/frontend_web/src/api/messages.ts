import { createMessagesApi } from "@shared/api/endpoints/messages";
import type { MessageOut } from "@shared/api/endpoints/messages";
import { http } from "./http";

const api = createMessagesApi(http);

export const listMessages = api.listMessages;
export const getUnreadCount = api.getUnreadCount;
export const markMessageRead = api.markMessageRead;

export type { MessageOut };



