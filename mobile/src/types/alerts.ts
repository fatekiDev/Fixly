// Tipos de las alertas: mismos campos que la colección `alerts` de MongoDB
// (ver database/schema/collections.js y docs/bd-nosql.md).
export type AlertUrgency = "low" | "medium" | "high";
export type AlertStatus =
  | "new"
  | "in_progress"
  | "awaiting_review"
  | "approved"
  | "declined";
export type ModerationStatus = "pending" | "approved" | "declined";
export type AlertArea = "Aseo" | "TI" | "Mantenimiento" | "Construcción";

export type AlertHistoryType =
  | "created"
  | "moderation_approved"
  | "moderation_declined"
  | "accepted"
  | "released"
  | "reassigned"
  | "resolved"
  | "closure_approved"
  | "closure_rejected";

// Evento del historial embebido en cada alerta.
export type AlertHistoryEntry = {
  type: AlertHistoryType;
  at: number;
  actorName: string;
  note?: string;
};

export type IssueAlert = {
  id: string;
  title: string;
  description: string;
  reporterId: string | null;
  reporterName: string;
  reporterAnonymized?: boolean;
  area: AlertArea;
  urgency: AlertUrgency;
  status: AlertStatus;
  moderationStatus: ModerationStatus;
  location: string;
  building: string;
  createdAt: number;
  managerId?: string;
  managerName?: string;
  photoUri?: string;
  evidenceUri?: string;
  history: AlertHistoryEntry[];
};
