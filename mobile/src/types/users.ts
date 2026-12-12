// Tipos de los usuarios: mismos campos que la colección `users` de MongoDB.
import type { AlertArea } from "@/types/alerts";

export type UserRole = "member" | "manager" | "admin";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  area?: AlertArea;
  profilePhotoUrl?: string;
  profilePhotoStatus?: "pending" | "approved" | "rejected" | "deleting";
  profilePhotoReviewDeadline?: number;
  profilePhotoRejectionReason?: string;
};

export const ROLE_LABELS: Record<UserRole, string> = {
  member: "Miembro",
  manager: "Encargado",
  admin: "Administrador",
};
