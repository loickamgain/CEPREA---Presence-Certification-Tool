import type { AxiosInstance } from "axios";

type ISODateTime = string;

export type MessageOut = {
  id: string;
  recipient_matricule: string;
  sender_matricule?: string | null;
  message_type: string;
  title: string;
  body: string;
  metadata?: Record<string, any> | null;
  created_at: ISODateTime;
  read_at?: ISODateTime | null;
};

function assertNonEmptyString(v: unknown, name: string): asserts v is string {
  console.assert(typeof v === "string" && v.trim().length > 0, `[messages] ${name} doit être une string non vide`);
}
function assertArray<T>(v: unknown, name: string): asserts v is T[] {
  console.assert(Array.isArray(v), `[messages] ${name} doit être un tableau`);
}

export function createMessagesApi(http: AxiosInstance) {
  async function listMessages(params?: {
    limit?: number | null;
    offset?: number | null;
    unread_only?: boolean | null;
  }): Promise<MessageOut[]> {
    const { data } = await http.get<MessageOut[]>("/messages", {
      params: {
        limit: params?.limit ?? undefined,
        offset: params?.offset ?? undefined,
        unread_only: params?.unread_only ?? undefined,
      },
    });
    assertArray<MessageOut>(data, "listMessages.data");
    return data;
  }

  async function getUnreadCount(): Promise<{ count: number }> {
    const { data } = await http.get<{ count: number }>("/messages/unread-count");
    console.assert(typeof data?.count === "number", "[getUnreadCount] count manquant");
    return data;
  }

  async function markMessageRead(messageId: string): Promise<MessageOut> {
    assertNonEmptyString(messageId, "messageId");
    const { data } = await http.post<MessageOut>(`/messages/${encodeURIComponent(messageId)}/read`);
    console.assert(typeof data?.id === "string", "[markMessageRead] id manquant");
    return data;
  }

  return {
    listMessages,
    getUnreadCount,
    markMessageRead,
  };
}
