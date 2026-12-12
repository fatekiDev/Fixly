import mongoose from "mongoose";

export const AREAS = ["Aseo", "TI", "Mantenimiento", "Construcción"];
export const HISTORY_EVENTS = [
  "created",
  "moderation_approved",
  "moderation_declined",
  "accepted",
  "released",
  "reassigned",
  "resolved",
  "closure_approved",
  "closure_rejected",
];

// Evento del historial embebido de la alerta (mismo formato que database/schema/collections.js).
const historyEntrySchema = new mongoose.Schema(
  {
    type: { type: String, enum: HISTORY_EVENTS, required: true },
    at: { type: Date, required: true, default: Date.now },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    actorName: { type: String, required: true, maxlength: 80 },
    note: { type: String, maxlength: 200 },
  },
  { _id: false },
);

const alertSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    reporterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reporterAnonymized: { type: Boolean, default: false },
    area: {
      type: String,
      enum: AREAS,
      required: true,
    },
    urgency: {
      type: String,
      enum: ["low", "medium", "high"],
      default: "medium",
      required: true,
    },
    status: {
      type: String,
      enum: ["new", "in_progress", "awaiting_review", "approved", "declined"],
      default: "new",
      required: true,
    },
    moderationStatus: {
      type: String,
      enum: ["pending", "approved", "declined"],
      default: "pending",
      required: true,
    },
    location: { type: String, required: true, trim: true, maxlength: 120 },
    building: { type: String, required: true, trim: true, maxlength: 120 },
    managerId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    photoMediaId: { type: mongoose.Schema.Types.ObjectId, ref: "Upload" },
    evidenceMediaId: { type: mongoose.Schema.Types.ObjectId, ref: "Upload" },
    history: { type: [historyEntrySchema], required: true },
  },
  { timestamps: true },
);

// Mismos índices que database/schema/indexes.js (cada uno sirve a una pantalla).
alertSchema.index({ reporterId: 1, createdAt: -1 }); // M1 Mis alertas, M4 Puntos
alertSchema.index({ area: 1, status: 1, createdAt: -1 }); // E1 Bandeja
alertSchema.index({ moderationStatus: 1, createdAt: -1 }); // A1 Moderación
alertSchema.index({ status: 1, createdAt: -1 }); // A2 Verificar cierre
alertSchema.index({ managerId: 1, status: 1, createdAt: -1 }); // E3 Bitácora

export function historyEvent(type, user, note) {
  return {
    type,
    at: new Date(),
    actorId: user._id ?? user.id,
    actorName: user.name,
    ...(note ? { note } : {}),
  };
}

alertSchema.set("toJSON", {
  transform(_document, result) {
    result.id = result._id.toString();
    result.createdAt = result.createdAt?.getTime();
    delete result._id;
    delete result.__v;
    delete result.updatedAt;
    return result;
  },
});

export const Alert = mongoose.model("Alert", alertSchema);
