import type { ISODateTime } from "./student";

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
