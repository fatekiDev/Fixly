import { HttpError } from "../utils/HttpError.js";

export function moderationUpdate(alert, valid) {
  if (alert.moderationStatus !== "pending") {
    throw new HttpError(409, "Esta publicación ya fue revisada.");
  }
  if (alert.status !== "new") {
    throw new HttpError(
      409,
      "Esta publicación ya está en gestión. Revisa el caso desde la pestaña de cierres.",
    );
  }
  return {
    moderationStatus: valid ? "approved" : "declined",
    status: valid ? "new" : "declined",
  };
}

export function assertAlertAvailableToManager(alert) {
  if (alert.moderationStatus !== "approved") {
    throw new HttpError(
      409,
      "Esta alerta debe ser aprobada por administración antes de que un encargado pueda gestionarla.",
    );
  }
  if (alert.status !== "new") {
    throw new HttpError(409, "La alerta ya no está disponible para aceptar.");
  }
}

export function closureUpdate(alert, approved) {
  if (alert.status !== "awaiting_review") {
    throw new HttpError(409, "Este cierre ya fue revisado o no está pendiente.");
  }
  return { status: approved ? "approved" : "in_progress" };
}
