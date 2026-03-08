import { apiClient } from "./apiClient";
import type { MessageOut } from "../types/messages";
import { assert } from "../utils/assert";

function assertArray<T>(value: unknown, name: string): asserts value is T[] {
  assert(Array.isArray(value), `${name} doit être un tableau`);
}

export async function listMessages(params?: {
  limit?: number | null;
  offset?: number | null;
  unread_only?: boolean | null;
}): Promise<MessageOut[]> {
  const { data } = await apiClient.get<MessageOut[]>("/messages", {
    params: {
      limit: params?.limit ?? undefined,
      offset: params?.offset ?? undefined,
      unread_only: params?.unread_only ?? undefined
    }
  });
  assertArray<MessageOut>(data, "listMessages.data");
  return data;
}

export async function getUnreadCount(): Promise<number> {
  const { data } = await apiClient.get<{ count: number }>("/messages/unread-count");
  assert(typeof data?.count === "number", "count manquant");
  return data.count;
}

export async function markMessageRead(messageId: string): Promise<MessageOut> {
  assert(messageId.trim().length > 0, "messageId requis");
  const { data } = await apiClient.post<MessageOut>(`/messages/${encodeURIComponent(messageId)}/read`);
  assert(typeof data?.id === "string", "id manquant");
  return data;
}
