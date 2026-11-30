// Consultas CRUD de Fixly, una por cada pantalla de la app móvil (códigos de docs/wireframes/).
// Las de lectura usan los datos del seed. Las de escritura trabajan sobre documentos que el
// propio script crea y al final borra, por lo que se puede ejecutar muchas veces sin alterar el seed.
//
//   npm run queries
import bcrypt from "bcryptjs";
import { ObjectId } from "mongodb";
import { show, withDatabase } from "../lib/connect.js";

const CAMILA = new ObjectId("66a000000000000000000001"); // miembro
const LUIS = new ObjectId("66a000000000000000000009"); // encargado de Mantenimiento
const CAROLINA = new ObjectId("66a000000000000000000011"); // administradora
const ALERT_SILLA = new ObjectId("66b000000000000000000001");
const urgencyRank = { $indexOfArray: [["high", "medium", "low"], "$urgency"] };
const listFields = { title: 1, status: 1, urgency: 1, area: 1, location: 1, createdAt: 1 };

await withDatabase(async (db) => {
  const users = db.collection("users");
  const alerts = db.collection("alerts");

  // ------------------------------------------------------------------ LECTURA

  // L1 Iniciar sesión — buscar la cuenta por correo (usa el índice único email_1).
  show(
    "L1 Iniciar sesión · findOne por correo",
    await users.findOne(
      { email: "camila.rojas@fixly.cl" },
      { projection: { name: 1, email: 1, role: 1, passwordHash: 1 } },
    ),
  );

  // M1 Mis alertas — alertas del miembro, filtro "En atención" o "Resueltas", más recientes primero.
  show(
    "M1 Mis alertas · filtro 'Todas' (más recientes primero)",
    await alerts.find({ reporterId: CAMILA }).project(listFields).sort({ createdAt: -1 }).toArray(),
  );
  show(
    "M1 Mis alertas · filtro 'Resueltas'",
    await alerts
      .find({ reporterId: CAMILA, status: { $in: ["awaiting_review", "approved"] } })
      .project(listFields)
      .sort({ createdAt: -1 })
      .toArray(),
  );

  // M3 / E2 Detalle por id — la alerta con el nombre de quien reporta y del encargado ($lookup)
  // y su historial embebido (ya viene dentro del documento, sin consultas extra).
  show(
    "M3 Detalle de alerta · por _id con $lookup a users",
    await alerts
      .aggregate([
        { $match: { _id: ALERT_SILLA } },
        { $lookup: { from: "users", localField: "reporterId", foreignField: "_id", as: "reporter", pipeline: [{ $project: { _id: 0, name: 1 } }] } },
        { $lookup: { from: "users", localField: "managerId", foreignField: "_id", as: "manager", pipeline: [{ $project: { _id: 0, name: 1, area: 1 } }] } },
        { $set: { reporter: { $first: "$reporter" }, manager: { $first: "$manager" } } },
        { $project: { reporterId: 0, managerId: 0, __v: 0, updatedAt: 0 } },
      ])
      .next(),
  );

  // E1 Bandeja del encargado — alertas nuevas de su área, ordenadas por urgencia y luego fecha.
  show(
    "E1 Bandeja · área Mantenimiento, filtro 'Nuevas', orden por urgencia",
    await alerts
      .aggregate([
        { $match: { area: "Mantenimiento", status: "new", moderationStatus: { $ne: "declined" } } },
        { $set: { urgencyRank } },
        { $sort: { urgencyRank: 1, createdAt: -1 } },
        { $project: { ...listFields, urgencyRank: 1 } },
      ])
      .toArray(),
  );
  show(
    "E1 Bandeja · filtro 'En atención' del encargado (más recientes primero)",
    await alerts
      .find({ area: "Mantenimiento", status: "in_progress", managerId: LUIS })
      .project(listFields)
      .sort({ createdAt: -1 })
      .toArray(),
  );

  // E3 Bitácora — casos que el encargado ya resolvió (en revisión, aprobados o declinados).
  show(
    "E3 Bitácora · casos resueltos por el encargado",
    await alerts
      .find({ managerId: LUIS, status: { $in: ["awaiting_review", "approved", "declined"] } })
      .project({ title: 1, status: 1, createdAt: 1 })
      .sort({ createdAt: -1 })
      .toArray(),
  );

  // A1 Moderación — publicaciones pendientes de revisar.
  show(
    "A1 Moderación · publicaciones pendientes",
    await alerts.find({ moderationStatus: "pending" }).project(listFields).sort({ createdAt: -1 }).toArray(),
  );

  // A2 Verificar cierre — alertas resueltas esperando aprobación del admin.
  show(
    "A2 Verificar cierre · cierres pendientes",
    await alerts
      .find({ status: "awaiting_review" })
      .project({ title: 1, area: 1, managerId: 1, evidenceMediaId: 1, createdAt: 1 })
      .sort({ createdAt: -1 })
      .toArray(),
  );

  // Admin Usuarios — lista de usuarios ordenada por rol, área y nombre (sin datos sensibles).
  show(
    "Admin Usuarios · listado ordenado por rol, área y nombre",
    await users
      .find({}, { projection: { _id: 0, name: 1, email: 1, role: 1, area: 1 } })
      .sort({ role: 1, area: 1, name: 1 })
      .toArray(),
  );

  // ------------------------------------------------------------------ ESCRITURA (crear / actualizar / eliminar)
  const now = () => new Date();
  const created = [];
  try {
    // R1 Crear cuenta — un miembro nuevo se registra.
    const registerDate = now();
    const newUser = {
      name: "Josefa Leiva Barría",
      email: `josefa.leiva.${Date.now()}@fixly.cl`,
      passwordHash: await bcrypt.hash("Josefa.2026", 10),
      role: "member",
      pushTokens: [],
      createdAt: registerDate,
      updatedAt: registerDate,
    };
    const { insertedId: josefa } = await users.insertOne(newUser);
    created.push(["users", josefa]);
    show("R1 Crear cuenta · insertOne en users", { insertedId: josefa, email: newUser.email });

    // M2 Nueva alerta — Josefa publica una alerta (nace pendiente de moderación).
    const newAlert = (title, description) => {
      const date = now();
      return {
        title,
        description,
        reporterId: josefa,
        area: "Mantenimiento",
        urgency: "medium",
        status: "new",
        moderationStatus: "pending",
        location: "Sala 208",
        building: "Pabellón de Aulas A",
        history: [{ type: "created", at: date, actorId: josefa, actorName: newUser.name }],
        createdAt: date,
        updatedAt: date,
      };
    };
    const { insertedId: alertA } = await alerts.insertOne(
      newAlert("Cortina rota en sala 208", "La cortina roller de la ventana se cortó y no se puede bajar; entra mucho sol."),
    );
    created.push(["alerts", alertA]);
    show("M2 Nueva alerta · insertOne en alerts", { insertedId: alertA });

    // M3 Detalle → "Retirar alerta" — el miembro elimina su alerta mientras sigue pendiente.
    const withdraw = await alerts.deleteOne({
      _id: alertA,
      reporterId: josefa,
      status: "new",
      moderationStatus: "pending",
    });
    show("M3 Retirar alerta · deleteOne (solo si sigue pendiente)", withdraw);

    // Segunda alerta para recorrer el flujo completo de actualizaciones.
    const { insertedId: alertB } = await alerts.insertOne(
      newAlert("Enchufe sin tapa en sala 208", "El enchufe bajo la ventana no tiene tapa y quedan los cables a la vista."),
    );
    created.push(["alerts", alertB]);

    // A1 Moderación — la administradora aprueba la publicación.
    show(
      "A1 Moderación · updateOne aprobar publicación",
      await alerts.updateOne(
        { _id: alertB, moderationStatus: "pending", status: "new" },
        {
          $set: { moderationStatus: "approved", updatedAt: now() },
          $push: { history: { type: "moderation_approved", at: now(), actorId: CAROLINA, actorName: "Carolina Mansilla Ortiz" } },
        },
      ),
    );

    // E2 Detalle y gestión — el encargado acepta la alerta (solo si sigue "new": evita que dos la tomen).
    show(
      "E2 Aceptar alerta · updateOne con condición de estado",
      await alerts.updateOne(
        { _id: alertB, status: "new", area: "Mantenimiento" },
        {
          $set: { status: "in_progress", managerId: LUIS, updatedAt: now() },
          $push: { history: { type: "accepted", at: now(), actorId: LUIS, actorName: "Luis Oyarzún Navarro" } },
        },
      ),
    );

    // E2 Resolver — sube evidencia y deja la alerta esperando revisión.
    const evidenceDate = now();
    const { insertedId: evidence } = await db.collection("uploads").insertOne({
      uploadedBy: LUIS,
      kind: "evidence",
      filename: `${crypto.randomUUID()}.jpg`,
      contentType: "image/jpeg",
      size: 245_118,
      createdAt: evidenceDate,
      updatedAt: evidenceDate,
    });
    created.push(["uploads", evidence]);
    show(
      "E2 Resolver alerta · updateOne con evidencia",
      await alerts.updateOne(
        { _id: alertB, status: "in_progress", managerId: LUIS },
        {
          $set: { status: "awaiting_review", evidenceMediaId: evidence, updatedAt: now() },
          $push: { history: { type: "resolved", at: now(), actorId: LUIS, actorName: "Luis Oyarzún Navarro" } },
        },
      ),
    );

    // A2 Verificar cierre — la administradora aprueba el cierre (el miembro gana 10 puntos).
    show(
      "A2 Aprobar cierre · findOneAndUpdate (devuelve el documento actualizado)",
      await alerts.findOneAndUpdate(
        { _id: alertB, status: "awaiting_review" },
        {
          $set: { status: "approved", updatedAt: now() },
          $push: { history: { type: "closure_approved", at: now(), actorId: CAROLINA, actorName: "Carolina Mansilla Ortiz" } },
        },
        { returnDocument: "after", projection: { title: 1, status: 1, history: 1 } },
      ),
    );
  } finally {
    // Limpieza: deja la base exactamente como la dejó el seed.
    for (const [collection, _id] of created.reverse()) {
      await db.collection(collection).deleteOne({ _id });
    }
    show("Limpieza de los documentos creados por este script", { eliminados: created.length });
  }
});
