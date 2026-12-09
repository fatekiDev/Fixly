// Carga los datos de prueba. Es idempotente: usa replaceOne con upsert sobre _id fijos,
// así que ejecutarlo varias veces deja exactamente los mismos documentos (no duplica).
//
//   npm run seed
import bcrypt from "bcryptjs";
import { withDatabase } from "../lib/connect.js";
import { alerts, uploads, users } from "./data.js";

// Contraseña común de las cuentas de prueba del avance (solo existe en la base fixly_avance).
const SEED_PASSWORD = "Fixly.Avance2026";

await withDatabase(async (db) => {
  if (db.databaseName === "Fixly") {
    throw new Error("Esta es la base real de la app. Usa MONGODB_DB=fixly_avance para los datos de prueba.");
  }

  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);
  const collections = [
    ["users", users.map((user) => ({ ...user, passwordHash }))],
    ["uploads", uploads],
    ["alerts", alerts],
  ];

  for (const [name, documents] of collections) {
    const result = await db.collection(name).bulkWrite(
      documents.map((document) => ({
        replaceOne: { filter: { _id: document._id }, replacement: document, upsert: true },
      })),
    );
    const total = await db.collection(name).countDocuments();
    console.log(
      `${name.padEnd(8)} → ${documents.length} en el seed | nuevos: ${result.upsertedCount} | reemplazados: ${result.matchedCount} | total en colección: ${total}`,
    );
  }
  console.log("\nTodas las alertas del seed están marcadas [SIMULADO] y no son evidencia de incidentes reales.");
  console.log(`Cuentas de prueba: cualquier correo del seed con la clave "${SEED_PASSWORD}".`);
});
