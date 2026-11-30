// Prueba de la validación: intenta insertar documentos inválidos y muestra cómo MongoDB los rechaza.
// Ningún documento queda guardado (todos fallan con el código 121 DocumentFailedValidation).
//
//   npm run schema:invalid
import { ObjectId } from "mongodb";
import { withDatabase } from "../lib/connect.js";

const now = new Date();

const attempts = [
  {
    collection: "alerts",
    reason: "fecha guardada como texto, urgencia fuera de la lista y sin historial",
    document: {
      title: "Enchufe quemado",
      description: "El enchufe de la sala echa chispas al conectar el proyector.",
      reporterId: new ObjectId(),
      area: "TI",
      urgency: "urgentísima",
      status: "new",
      moderationStatus: "pending",
      location: "Sala 12",
      building: "Pabellón de Aulas",
      createdAt: "2026-11-30",
      updatedAt: now,
    },
  },
  {
    collection: "alerts",
    reason: "alerta 'en atención' sin encargado asignado (regla de negocio)",
    document: {
      title: "Gotera en pasillo",
      description: "Cae agua del techo frente a la sala 105 cuando llueve.",
      reporterId: new ObjectId(),
      area: "Mantenimiento",
      urgency: "high",
      status: "in_progress",
      moderationStatus: "approved",
      location: "Pasillo sala 105",
      building: "Pabellón de Aulas",
      history: [{ type: "created", at: now, actorId: new ObjectId(), actorName: "Camila Rojas" }],
      createdAt: now,
      updatedAt: now,
    },
  },
  {
    collection: "users",
    reason: "encargado sin área y contraseña en texto plano",
    document: {
      name: "Jorge Vidal",
      email: "jorge.vidal@fixly.cl",
      passwordHash: "miClave123",
      role: "manager",
      createdAt: now,
      updatedAt: now,
    },
  },
  {
    collection: "uploads",
    reason: "tipo de archivo no permitido y tamaño mayor a 5 MB",
    document: {
      uploadedBy: new ObjectId(),
      kind: "report",
      filename: "c0ffee00-0000-4000-8000-000000000000.jpg",
      contentType: "application/pdf",
      size: 9_000_000,
      createdAt: now,
      updatedAt: now,
    },
  },
];

await withDatabase(async (db) => {
  for (const { collection, reason, document } of attempts) {
    console.log(`\n--- insertOne en ${collection}: ${reason}`);
    try {
      await db.collection(collection).insertOne(document);
      console.log("✘ ¡Se insertó! La validación no está activa. Ejecuta primero: npm run schema");
      process.exitCode = 1;
    } catch (error) {
      console.log(`✔ Rechazado por MongoDB: ${error.message} (código ${error.code})`);
      for (const rule of summarize(error.errInfo?.details)) {
        console.log(`   · ${rule}`);
      }
    }
  }
});

// Resume el detalle que entrega MongoDB (errInfo.details) en líneas legibles.
function summarize(details) {
  const lines = [];
  const walk = (node, path = "") => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach((child) => walk(child, path));
      return;
    }
    if (node.operatorName === "required" && node.missingProperties) {
      lines.push(`${path || "documento"}: faltan los campos ${node.missingProperties.join(", ")}`);
    }
    if (node.propertyName) {
      const reason = node.details?.[0];
      if (reason?.reason) {
        const considered = reason.consideredValue !== undefined ? ` (valor: ${JSON.stringify(reason.consideredValue)})` : "";
        lines.push(`${node.propertyName}: ${reason.reason}${considered}`);
      }
    }
    if (["anyOf", "oneOf"].includes(node.operatorName)) {
      lines.push(`${node.operatorName}: no cumple ninguna de las reglas condicionales (rol/área o estado/encargado)`);
    }
    for (const value of Object.values(node)) walk(value, path);
  };
  walk(details);
  return [...new Set(lines)];
}
