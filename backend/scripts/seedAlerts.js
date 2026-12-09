// Carga alertas realistas del campus en la base configurada en backend/.env.
// Usa los modelos de Mongoose, así que cada documento pasa por la validación del servidor.
// Es idempotente: no repite alertas con el mismo título y reportante.
//
//   node scripts/seedAlerts.js
import "dotenv/config";
import mongoose from "mongoose";
import { getConfig } from "../src/config/env.js";
import { Alert } from "../src/models/Alert.js";
import { User } from "../src/models/User.js";

const hoursAgo = (hours) => new Date(Date.now() - hours * 3_600_000);

// flow: pending (sin moderar) | new (aprobada) | in_progress (en atención).
// Las resueltas y cerradas exigen una foto de evidencia en el esquema, por eso no se siembran.
const specs = [
  { title: "Basurero desbordado en patio central", description: "El contenedor del patio central está lleno y hay bolsas acumuladas alrededor desde la tarde.", area: "Aseo", urgency: "low", location: "Patio central, junto a la cafetería", building: "Sede Castro, ULAGOS", flow: "new", ago: 70 },
  { title: "Foco quemado en pasillo del segundo piso", description: "El foco frente a la sala 214 no enciende y el pasillo queda oscuro en las tardes.", area: "Mantenimiento", urgency: "medium", location: "Pasillo segundo piso, frente a sala 214", building: "Pabellón de Aulas A", flow: "new", ago: 60 },
  { title: "Proyector sin señal HDMI", description: "El proyector de la sala 104 enciende pero no detecta señal por HDMI con ningún computador.", area: "TI", urgency: "high", location: "Sala 104", building: "Pabellón de Aulas B", flow: "in_progress", ago: 52 },
  { title: "Wifi intermitente en biblioteca", description: "La red inalámbrica del segundo piso se desconecta cada pocos minutos en la sala de estudio.", area: "TI", urgency: "medium", location: "Sala de estudio, segundo piso", building: "Biblioteca Central", flow: "in_progress", ago: 46 },
  { title: "Teclado dañado en laboratorio", description: "El teclado del puesto 12 tiene varias teclas que no responden, incluida la barra espaciadora.", area: "TI", urgency: "low", location: "Laboratorio de Computación 1, puesto 12", building: "Edificio de Laboratorios", flow: "new", ago: 40 },
  { title: "Grieta en muro del gimnasio", description: "Apareció una grieta diagonal de casi un metro en el muro norte, cerca de las graderías.", area: "Construcción", urgency: "high", location: "Muro norte, junto a graderías", building: "Gimnasio", flow: "pending", ago: 30 },
  { title: "Filtración bajo lavamanos", description: "Hay agua acumulada bajo el segundo lavamanos del baño de hombres y el piso queda resbaloso.", area: "Mantenimiento", urgency: "high", location: "Baño de hombres, primer piso", building: "Casino Estudiantil", flow: "pending", ago: 20 },
  { title: "Baño sin papel higiénico", description: "Los tres cubículos del baño de mujeres del primer piso no tienen papel desde la mañana.", area: "Aseo", urgency: "medium", location: "Baño de mujeres, primer piso", building: "Biblioteca Central", flow: "new", ago: 8 },
];

const config = getConfig();
await mongoose.connect(config.mongodbUri);

try {
  const members = await User.find({ role: "member" }).sort({ createdAt: 1 });
  const admin = await User.findOne({ role: "admin" });
  const manager = await User.findOne({ role: "manager", area: "TI" });
  if (members.length === 0 || !admin || !manager) {
    throw new Error("Hacen falta al menos un miembro, un administrador y un encargado de TI.");
  }

  let created = 0;
  for (const [index, spec] of specs.entries()) {
    const reporter = members[index % members.length];
    if (await Alert.exists({ title: spec.title, reporterId: reporter._id })) continue;

    const start = hoursAgo(spec.ago);
    const event = (type, actor, minutes) => ({
      type,
      at: new Date(start.getTime() + minutes * 60_000),
      actorId: actor._id,
      actorName: actor.name,
    });
    const history = [event("created", reporter, 0)];
    const document = {
      title: spec.title,
      description: spec.description,
      area: spec.area,
      urgency: spec.urgency,
      location: spec.location,
      building: spec.building,
      reporterId: reporter._id,
      status: "new",
      moderationStatus: "pending",
      createdAt: start,
      history,
    };

    if (spec.flow !== "pending") {
      document.moderationStatus = "approved";
      history.push(event("moderation_approved", admin, 20));
    }
    if (["in_progress", "awaiting_review", "approved"].includes(spec.flow)) {
      document.status = "in_progress";
      document.managerId = manager._id;
      history.push(event("accepted", manager, 60));
    }
    if (["awaiting_review", "approved"].includes(spec.flow)) {
      document.status = "awaiting_review";
      history.push(event("resolved", manager, 180));
    }
    if (spec.flow === "approved") {
      document.status = "approved";
      history.push(event("closure_approved", admin, 240));
    }

    await Alert.create(document);
    created += 1;
  }

  console.log(`Alertas creadas: ${created}. Total en la colección: ${await Alert.countDocuments()}.`);
} finally {
  await mongoose.disconnect();
}
