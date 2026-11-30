// Agregaciones de Fixly ($match, $group, $lookup, $unwind...), cada una ligada a una pantalla.
//
//   npm run aggregations
import { ObjectId } from "mongodb";
import { show, withDatabase } from "../lib/connect.js";

const CAMILA = new ObjectId("66a000000000000000000001");
const LUIS = new ObjectId("66a000000000000000000009");
const DAY_MS = 24 * 60 * 60 * 1000;

// Fecha de un evento del historial embebido (por ejemplo, cuándo se resolvió).
const eventDate = (type) => ({
  $let: {
    vars: { found: { $first: { $filter: { input: "$history", cond: { $eq: ["$$this.type", type] } } } } },
    in: "$$found.at",
  },
});

await withDatabase(async (db) => {
  const alerts = db.collection("alerts");

  // E3 Bitácora — estadísticas reales del encargado (antes estaban escritas a mano en la app):
  // casos resueltos, aprobados y tiempo promedio entre la creación y la resolución.
  show(
    "E3 Bitácora · estadísticas del encargado ($match + $group)",
    await alerts
      .aggregate([
        { $match: { managerId: LUIS, status: { $in: ["awaiting_review", "approved"] } } },
        { $set: { resolvedAt: eventDate("resolved") } },
        {
          $group: {
            _id: "$managerId",
            resueltos: { $sum: 1 },
            aprobados: { $sum: { $cond: [{ $eq: ["$status", "approved"] }, 1, 0] } },
            promedioMs: { $avg: { $subtract: ["$resolvedAt", "$createdAt"] } },
          },
        },
        { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "encargado" } },
        {
          $project: {
            _id: 0,
            encargado: { $first: "$encargado.name" },
            resueltos: 1,
            aprobados: 1,
            tiempoPromedioDias: { $round: [{ $divide: ["$promedioMs", DAY_MS] }, 1] },
          },
        },
      ])
      .toArray(),
  );

  // M4 Perfil y puntos — puntos del miembro: 90 iniciales + 10 por cada alerta con cierre aprobado,
  // y un resumen de sus alertas por estado.
  show(
    "M4 Perfil y puntos · puntos y alertas por estado ($match + $group)",
    await alerts
      .aggregate([
        { $match: { reporterId: CAMILA } },
        { $group: { _id: "$status", cantidad: { $sum: 1 } } },
        { $sort: { cantidad: -1 } },
        {
          $group: {
            _id: null,
            porEstado: { $push: { estado: "$_id", cantidad: "$cantidad" } },
            aprobadas: { $sum: { $cond: [{ $eq: ["$_id", "approved"] }, "$cantidad", 0] } },
          },
        },
        { $project: { _id: 0, porEstado: 1, aprobadas: 1, puntos: { $add: [90, { $multiply: ["$aprobadas", 10] }] } } },
      ])
      .toArray(),
  );

  // Admin Perfil — panorama de la institución: alertas por área y estado.
  show(
    "Admin Perfil · alertas por área y estado ($group)",
    await alerts
      .aggregate([
        { $group: { _id: { area: "$area", status: "$status" }, cantidad: { $sum: 1 } } },
        { $group: { _id: "$_id.area", total: { $sum: "$cantidad" }, estados: { $push: { k: "$_id.status", v: "$cantidad" } } } },
        { $project: { _id: 0, area: "$_id", total: 1, estados: { $arrayToObject: "$estados" } } },
        { $sort: { total: -1, area: 1 } },
      ])
      .toArray(),
  );

  // Admin Usuarios — ranking de miembros por puntos ($match + $group + $lookup).
  show(
    "Admin Usuarios · ranking de miembros por alertas aprobadas ($lookup)",
    await alerts
      .aggregate([
        { $match: { status: "approved" } },
        { $group: { _id: "$reporterId", aprobadas: { $sum: 1 } } },
        { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "miembro" } },
        { $unwind: "$miembro" },
        {
          $project: {
            _id: 0,
            miembro: "$miembro.name",
            aprobadas: 1,
            puntos: { $add: [90, { $multiply: ["$aprobadas", 10] }] },
          },
        },
        { $sort: { puntos: -1, miembro: 1 } },
      ])
      .toArray(),
  );

  // M3 Detalle → Seguimiento — línea de tiempo a partir del historial embebido ($unwind).
  show(
    "M3 Seguimiento · historial embebido desplegado con $unwind",
    await alerts
      .aggregate([
        { $match: { _id: new ObjectId("66b000000000000000000006") } },
        { $unwind: "$history" },
        { $project: { _id: 0, titulo: "$title", evento: "$history.type", fecha: "$history.at", por: "$history.actorName", nota: "$history.note" } },
      ])
      .toArray(),
  );
});
