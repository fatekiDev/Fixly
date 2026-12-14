import mongoose from "mongoose";
import { Alert, historyEvent } from "../models/Alert.js";
import { User } from "../models/User.js";
import { Upload } from "../models/Upload.js";
import { HttpError } from "../utils/HttpError.js";
import { parseInput } from "../utils/validate.js";
import {
  closureReviewSchema,
  createAlertSchema,
  moderationSchema,
  reassignAlertSchema,
  resolveAlertSchema,
} from "../schemas/alertSchemas.js";
import {
  assertAlertAvailableToManager,
  closureUpdate,
  moderationUpdate,
} from "../domain/alertWorkflow.js";
import { calculateMemberPoints } from "../domain/memberPoints.js";
import { dispatchPushNotification } from "../services/pushNotifications.js";
import { deleteUploadFile } from "./uploadController.js";

function canViewAlert(alert, user) {
  const reporterId = alert.reporterId?._id?.toString() ?? alert.reporterId?.toString();
  const managerId = alert.managerId?._id?.toString() ?? alert.managerId?.toString();
  return (
    user.role === "admin" ||
    reporterId === user.id ||
    managerId === user.id ||
    (user.role === "manager" && alert.area === user.area)
  );
}

function populateAlert(query) {
  return query
    .populate("reporterId", "name")
    .populate("managerId", "name");
}

function serializeAlert(alert) {
  const result = alert.toObject();
  result.id = alert.id;
  result.reporterId =
    alert.reporterId?._id?.toString() ??
    alert.reporterId?.toString() ??
    null;
  result.reporterName =
    alert.reporterId?.name ??
    (alert.reporterAnonymized ? "Usuario eliminado" : "");
  result.managerId = alert.managerId?._id?.toString() ?? alert.managerId?.toString();
  result.managerName = alert.managerId?.name;
  const photoMediaId =
    alert.photoMediaId?._id?.toString() ?? alert.photoMediaId?.toString();
  const evidenceMediaId =
    alert.evidenceMediaId?._id?.toString() ?? alert.evidenceMediaId?.toString();
  result.photoUrl = photoMediaId
    ? `/api/uploads/${photoMediaId}`
    : result.photoUrl;
  result.evidenceUrl = evidenceMediaId
    ? `/api/uploads/${evidenceMediaId}`
    : result.evidenceUrl;
  delete result.photoMediaId;
  delete result.evidenceMediaId;
  result.history = (alert.history ?? []).map((entry) => ({
    type: entry.type,
    at: entry.at?.getTime(),
    actorName: entry.actorName,
    ...(entry.note ? { note: entry.note } : {}),
  }));
  result.createdAt = alert.createdAt?.getTime();
  delete result._id;
  delete result.__v;
  delete result.updatedAt;
  return result;
}

export async function listAlerts(request, response) {
  const query = {};
  if (request.user.role === "member") {
    query.reporterId = request.user.id;
  } else if (request.user.role === "manager") {
    query.area = request.user.area;
    query.$or = [
      { moderationStatus: "approved" },
      { status: { $ne: "new" } },
    ];
  }

  const alerts = await populateAlert(
    Alert.find(query).sort({ createdAt: -1 }).limit(200),
  );
  response.json({ alerts: alerts.map(serializeAlert) });
}

export async function listPendingModeration(_request, response) {
  const alerts = await populateAlert(
    Alert.find({ moderationStatus: "pending", status: "new" })
      .sort({ createdAt: -1 })
      .limit(200),
  );
  response.json({ alerts: alerts.map(serializeAlert) });
}

export async function listPendingClosures(_request, response) {
  const alerts = await populateAlert(
    Alert.find({ status: "awaiting_review" }).sort({ createdAt: -1 }).limit(200),
  );
  response.json({ alerts: alerts.map(serializeAlert) });
}

export async function getAlert(request, response) {
  const alert = await populateAlert(Alert.findById(request.params.id));
  if (!alert) {
    throw new HttpError(404, "No encontramos esta alerta.");
  }
  if (!canViewAlert(alert, request.user)) {
    throw new HttpError(403, "No tienes permiso para ver esta alerta.");
  }
  response.json({ alert: serializeAlert(alert) });
}

export async function createAlert(request, response) {
  const input = parseInput(createAlertSchema, request.body);
  const { photoId, ...alertInput } = input;
  if (photoId) {
    const photo = await Upload.findOne({
      _id: photoId,
      uploadedBy: request.user.id,
      kind: "report",
    });
    if (!photo) {
      throw new HttpError(400, "La foto del reporte no está disponible.");
    }
  }
  const alert = await Alert.create({
    ...alertInput,
    ...(photoId ? { photoMediaId: photoId } : {}),
    reporterId: request.user.id,
    status: "new",
    moderationStatus: "pending",
    history: [historyEvent("created", request.user)],
  });
  const populated = await populateAlert(Alert.findById(alert.id));
  response.status(201).json({ alert: serializeAlert(populated) });
}

export async function acceptAlert(request, response) {
  const alertToAccept = await Alert.findById(request.params.id);
  if (!alertToAccept) {
    throw new HttpError(404, "No encontramos esta alerta.");
  }
  if (alertToAccept.area !== request.user.area) {
    throw new HttpError(403, "Esta alerta pertenece a otra área.");
  }
  assertAlertAvailableToManager(alertToAccept);
  const alert = await Alert.findOneAndUpdate(
    {
      _id: alertToAccept.id,
      status: "new",
      moderationStatus: "approved",
    },
    {
      $set: { status: "in_progress", managerId: request.user.id },
      $push: { history: historyEvent("accepted", request.user) },
    },
    { new: true, runValidators: true },
  );
  if (!alert) {
    throw new HttpError(409, "La alerta ya no está disponible para aceptar.");
  }
  await dispatchPushNotification(
    { _id: alert.reporterId },
    {
      title: "Actualización de tu alerta",
      body: "Un encargado comenzó a atender tu alerta.",
      data: { alertId: alert.id, destination: "member" },
    },
  );
  response.json({ alert: serializeAlert(await populateAlert(Alert.findById(alert.id))) });
}

export async function reassignAlert(request, response) {
  const input = parseInput(reassignAlertSchema, request.body);
  if (input.area === request.user.area) {
    throw new HttpError(400, "Selecciona un área distinta a la actual.");
  }

  const destinationManager = await User.findOne({
    role: "manager",
    area: input.area,
  }).select("_id");
  if (!destinationManager) {
    throw new HttpError(409, "No hay un encargado registrado para esa área.");
  }

  const alert = await Alert.findOneAndUpdate(
    {
      _id: request.params.id,
      area: request.user.area,
      status: "new",
      moderationStatus: "approved",
    },
    {
      $set: { area: input.area },
      $unset: { managerId: 1 },
      $push: {
        history: historyEvent(
          "reassigned",
          request.user,
          `Derivada de ${request.user.area} a ${input.area}`,
        ),
      },
    },
    { new: true, runValidators: true },
  );
  if (!alert) {
    const existingAlert = await Alert.exists({ _id: request.params.id });
    if (!existingAlert) {
      throw new HttpError(404, "No encontramos esta alerta.");
    }
    throw new HttpError(
      409,
      "Solo puedes derivar alertas aprobadas, nuevas y de tu área.",
    );
  }

  await dispatchPushNotification(
    { role: "manager", area: input.area },
    {
      title: "Alerta derivada a tu área",
      body: `Hay una alerta pendiente en ${input.area}.`,
      data: { alertId: alert.id, destination: "manager" },
    },
  );
  response.json({
    alert: serializeAlert(await populateAlert(Alert.findById(alert.id))),
  });
}

export async function releaseAlert(request, response) {
  const alert = await Alert.findOneAndUpdate(
    { _id: request.params.id, status: "in_progress", managerId: request.user.id },
    {
      $set: { status: "new" },
      $unset: { managerId: 1 },
      $push: { history: historyEvent("released", request.user) },
    },
    { new: true, runValidators: true },
  );
  if (!alert) {
    throw new HttpError(409, "No puedes liberar una alerta que no tienes asignada.");
  }
  await dispatchPushNotification(
    { _id: alert.reporterId },
    {
      title: "Actualización de tu alerta",
      body: "Tu alerta volvió a estar pendiente.",
      data: { alertId: alert.id, destination: "member" },
    },
  );
  response.json({ alert: serializeAlert(await populateAlert(Alert.findById(alert.id))) });
}

export async function resolveAlert(request, response) {
  const input = parseInput(resolveAlertSchema, request.body);
  const evidence = await Upload.findOne({
    _id: input.evidenceId,
    uploadedBy: request.user.id,
    kind: "evidence",
  });
  if (!evidence) {
    throw new HttpError(400, "La evidencia no está disponible.");
  }
  const alert = await Alert.findOneAndUpdate(
    { _id: request.params.id, status: "in_progress", managerId: request.user.id },
    {
      $set: {
        status: "awaiting_review",
        evidenceMediaId: input.evidenceId,
      },
      $push: { history: historyEvent("resolved", request.user) },
    },
    { new: true, runValidators: true },
  );
  if (!alert) {
    throw new HttpError(409, "No puedes resolver una alerta que no tienes asignada.");
  }
  await Promise.all([
    dispatchPushNotification(
      { _id: alert.reporterId },
      {
        title: "Actualización de tu alerta",
        body: "Tu alerta fue resuelta y espera revisión.",
        data: { alertId: alert.id, destination: "member" },
      },
    ),
    dispatchPushNotification(
      { role: "admin" },
      {
        title: "Cierre pendiente de revisión",
        body: "Hay un cierre de alerta esperando tu revisión.",
        data: { alertId: alert.id, destination: "admin" },
      },
    ),
  ]);
  response.json({ alert: serializeAlert(await populateAlert(Alert.findById(alert.id))) });
}

export async function moderateAlert(request, response) {
  const input = parseInput(moderationSchema, request.body);
  const currentAlert = await Alert.findById(request.params.id);
  if (!currentAlert) {
    throw new HttpError(404, "No encontramos esta alerta.");
  }
  const update = moderationUpdate(currentAlert, input.valid);
  const alert = await Alert.findOneAndUpdate(
    { _id: currentAlert.id, moderationStatus: "pending", status: "new" },
    {
      $set: update,
      $push: {
        history: historyEvent(
          input.valid ? "moderation_approved" : "moderation_declined",
          request.user,
        ),
      },
    },
    { new: true, runValidators: true },
  );
  if (!alert) {
    throw new HttpError(409, "La publicación fue revisada por otra sesión.");
  }
  const notifications = [
    dispatchPushNotification(
      { _id: alert.reporterId },
      {
        title: "Actualización de tu alerta",
        body: input.valid
          ? "Tu alerta fue aprobada para su gestión."
          : "Tu alerta fue declinada por administración.",
        data: { alertId: alert.id, destination: "member" },
      },
    ),
  ];
  if (input.valid) {
    notifications.push(
      dispatchPushNotification(
        { role: "manager", area: alert.area },
        {
          title: "Nueva alerta para tu área",
          body: `Hay una nueva alerta aprobada en ${alert.area}.`,
          data: { alertId: alert.id, destination: "manager" },
        },
      ),
    );
  }
  await Promise.all(notifications);
  response.json({ alert: serializeAlert(await populateAlert(Alert.findById(alert.id))) });
}

export async function reassignPendingAlert(request, response) {
  const input = parseInput(reassignAlertSchema, request.body);
  const currentAlert = await Alert.findById(request.params.id);
  if (!currentAlert) {
    throw new HttpError(404, "No encontramos esta alerta.");
  }
  if (
    currentAlert.moderationStatus !== "pending" ||
    currentAlert.status !== "new"
  ) {
    throw new HttpError(
      409,
      "Solo puedes corregir el área de publicaciones nuevas pendientes de revisión.",
    );
  }
  if (input.area === currentAlert.area) {
    throw new HttpError(400, "Selecciona un área distinta a la actual.");
  }

  const destinationManager = await User.findOne({
    role: "manager",
    area: input.area,
  }).select("_id");
  if (!destinationManager) {
    throw new HttpError(409, "No hay un encargado registrado para esa área.");
  }

  const alert = await Alert.findOneAndUpdate(
    {
      _id: currentAlert.id,
      moderationStatus: "pending",
      status: "new",
    },
    {
      $set: { area: input.area },
      $push: {
        history: historyEvent(
          "reassigned",
          request.user,
          `Área corregida de ${currentAlert.area} a ${input.area}`,
        ),
      },
    },
    { new: true, runValidators: true },
  );
  if (!alert) {
    throw new HttpError(409, "La publicación cambió mientras corregías el área.");
  }

  response.json({
    alert: serializeAlert(await populateAlert(Alert.findById(alert.id))),
  });
}

export async function reviewClosure(request, response) {
  const input = parseInput(closureReviewSchema, request.body);
  const currentAlert = await Alert.findById(request.params.id);
  if (!currentAlert) {
    throw new HttpError(404, "No encontramos esta alerta.");
  }
  const update = closureUpdate(currentAlert, input.approved);
  const alert = await Alert.findOneAndUpdate(
    { _id: currentAlert.id, status: "awaiting_review" },
    {
      $set: update,
      $push: {
        history: historyEvent(
          input.approved ? "closure_approved" : "closure_rejected",
          request.user,
        ),
      },
    },
    { new: true, runValidators: true },
  );
  if (!alert) {
    throw new HttpError(409, "El cierre fue revisado por otra sesión.");
  }
  await dispatchPushNotification(
    { _id: alert.reporterId },
    {
      title: "Actualización de tu alerta",
      body: input.approved
        ? "Administración aprobó el cierre de tu alerta."
        : "Administración solicitó continuar trabajando en tu alerta.",
      data: { alertId: alert.id, destination: "member" },
    },
  );
  response.json({ alert: serializeAlert(await populateAlert(Alert.findById(alert.id))) });
}

export async function getMemberPoints(request, response) {
  const userId = request.params.userId;
  if (request.user.role !== "admin" && request.user.id !== userId) {
    throw new HttpError(403, "Solo puedes consultar tus propios puntos.");
  }
  if (!mongoose.isValidObjectId(userId)) {
    throw new HttpError(400, "El identificador de usuario no es válido.");
  }
  const user = await User.findById(userId);
  if (!user) {
    throw new HttpError(404, "No encontramos este usuario.");
  }
  const approvedClosures = await Alert.countDocuments({
    reporterId: userId,
    status: "approved",
  });
  const points = calculateMemberPoints(approvedClosures);
  response.json({ userId, points });
}

// M3 Detalle → "Retirar alerta": el miembro elimina su propia alerta
// solo mientras nadie la ha revisado (pendiente de moderación y sin encargado).
export async function deleteAlert(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) {
    throw new HttpError(400, "El identificador de la alerta no es válido.");
  }
  const alert = await Alert.findOneAndDelete({
    _id: request.params.id,
    reporterId: request.user.id,
    status: "new",
    moderationStatus: "pending",
  });
  if (!alert) {
    const exists = await Alert.exists({ _id: request.params.id });
    if (!exists) {
      throw new HttpError(404, "No encontramos esta alerta.");
    }
    throw new HttpError(
      409,
      "Solo puedes retirar tus alertas mientras siguen pendientes de revisión.",
    );
  }
  if (alert.photoMediaId) {
    await deleteUploadFile(alert.photoMediaId);
  }
  response.status(204).end();
}

// E3 Bitácora: estadísticas reales del encargado calculadas con una agregación
// (casos resueltos, aprobados y días promedio entre la creación y la resolución).
export async function getManagerStats(request, response) {
  const allowedBuckets = new Set(["hour", "day", "week", "month"]);
  const { from: rawFrom, to: rawTo, bucket: rawBucket = "month" } = request.query;
  const bucket = String(rawBucket);
  if (!allowedBuckets.has(bucket)) {
    throw new HttpError(400, "El intervalo del dashboard no es válido.");
  }

  let dateRange = null;
  if (rawFrom !== undefined || rawTo !== undefined) {
    const from = Number(rawFrom);
    const to = Number(rawTo);
    if (
      typeof rawFrom !== "string" ||
      typeof rawTo !== "string" ||
      !/^\d+$/.test(rawFrom) ||
      !/^\d+$/.test(rawTo) ||
      !Number.isSafeInteger(from) ||
      !Number.isSafeInteger(to) ||
      Number.isNaN(new Date(from).getTime()) ||
      Number.isNaN(new Date(to).getTime()) ||
      from >= to
    ) {
      throw new HttpError(400, "El rango de fechas del dashboard no es válido.");
    }
    dateRange = { $gte: new Date(from), $lt: new Date(to) };
  }

  const resolvedMatch = {
    status: { $in: ["awaiting_review", "approved"] },
    resolvedAt: { $type: "date", ...(dateRange ?? {}) },
  };
  const [stats] = await Alert.aggregate([
    {
      $match: {
        managerId: request.user._id,
      },
    },
    {
      $set: {
        resolvedAt: {
          $let: {
            vars: {
              found: {
                $last: {
                  $filter: {
                    input: "$history",
                    cond: { $eq: ["$$this.type", "resolved"] },
                  },
                },
              },
            },
            in: "$$found.at",
          },
        },
      },
    },
    {
      $facet: {
        summary: [
          { $match: resolvedMatch },
          {
            $group: {
              _id: null,
              resolved: { $sum: 1 },
              approved: {
                $sum: { $cond: [{ $eq: ["$status", "approved"] }, 1, 0] },
              },
              awaitingReview: {
                $sum: {
                  $cond: [{ $eq: ["$status", "awaiting_review"] }, 1, 0],
                },
              },
              averageMs: {
                $avg: { $subtract: ["$resolvedAt", "$createdAt"] },
              },
            },
          },
        ],
        timeline: [
          { $match: resolvedMatch },
          {
            $set: {
              bucketAt: {
                $dateTrunc: {
                  date: { $toDate: "$resolvedAt" },
                  unit: bucket,
                  timezone: "America/Santiago",
                  ...(bucket === "week" ? { startOfWeek: "monday" } : {}),
                },
              },
            },
          },
          {
            $group: {
              _id: "$bucketAt",
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ],
        urgency: [
          { $match: resolvedMatch },
          {
            $group: {
              _id: "$urgency",
              count: { $sum: 1 },
            },
          },
        ],
        active: [
          { $match: { status: "in_progress" } },
          { $count: "count" },
        ],
      },
    },
  ]);
  const DAY_MS = 24 * 60 * 60 * 1000;
  const summary = stats?.summary[0];
  const urgency = { low: 0, medium: 0, high: 0 };
  for (const item of stats?.urgency ?? []) {
    if (item._id in urgency) urgency[item._id] = item.count;
  }

  response.json({
    resolved: summary?.resolved ?? 0,
    approved: summary?.approved ?? 0,
    awaitingReview: summary?.awaitingReview ?? 0,
    active: stats?.active[0]?.count ?? 0,
    averageDays:
      summary?.averageMs != null
        ? Math.round((summary.averageMs / DAY_MS) * 10) / 10
        : null,
    timeline: (stats?.timeline ?? []).map((item) => ({
      timestamp: item._id.getTime(),
      count: item.count,
    })),
    urgency,
  });
}
