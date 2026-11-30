// Demuestra el efecto de los índices con explain("executionStats"):
//   1) elimina los índices de la colección (menos _id) y ejecuta la consulta → COLLSCAN
//   2) crea los índices definidos en schema/indexes.js y repite la consulta → IXSCAN
// Al terminar, todos los índices quedan creados.
//
//   npm run indexes
import { ObjectId } from "mongodb";
import { withDatabase } from "../lib/connect.js";
import { INDEXES } from "../schema/indexes.js";

const cases = [
  {
    screen: "L1 Iniciar sesión",
    collection: "users",
    index: "email_1",
    description: 'users.find({ email: "luis.oyarzun@fixly.cl" })',
    run: (c) => c.find({ email: "luis.oyarzun@fixly.cl" }),
  },
  {
    screen: "E1 Bandeja del encargado",
    collection: "alerts",
    index: "area_1_status_1_createdAt_-1",
    description: 'alerts.find({ area: "Mantenimiento", status: "new" }).sort({ createdAt: -1 })',
    run: (c) => c.find({ area: "Mantenimiento", status: "new" }).sort({ createdAt: -1 }),
  },
  {
    screen: "M1 Mis alertas",
    collection: "alerts",
    index: "reporterId_1_createdAt_-1",
    description: "alerts.find({ reporterId: Camila }).sort({ createdAt: -1 })",
    run: (c) => c.find({ reporterId: new ObjectId("66a000000000000000000001") }).sort({ createdAt: -1 }),
  },
  {
    screen: "E3 Bitácora",
    collection: "alerts",
    index: "managerId_1_status_1_createdAt_-1",
    description: 'alerts.find({ managerId: Luis, status: { $in: ["awaiting_review", "approved"] } })',
    run: (c) =>
      c.find({ managerId: new ObjectId("66a000000000000000000009"), status: { $in: ["awaiting_review", "approved"] } }),
  },
];

// "FETCH > IXSCAN(email_1)" a partir del plan ganador.
function stages(plan) {
  const names = [];
  for (let node = plan; node; node = node.inputStage ?? node.inputStages?.[0]) {
    names.push(node.indexName ? `${node.stage}(${node.indexName})` : node.stage);
  }
  return names.join(" > ");
}

async function measure(collection, run) {
  const explain = await run(collection).explain("executionStats");
  const stats = explain.executionStats;
  return {
    plan: stages(explain.queryPlanner.winningPlan.queryPlan ?? explain.queryPlanner.winningPlan),
    devueltos: stats.nReturned,
    clavesExaminadas: stats.totalKeysExamined,
    documentosExaminados: stats.totalDocsExamined,
    ms: stats.executionTimeMillis,
  };
}

async function dropSecondaryIndexes(collection) {
  for (const index of await collection.indexes()) {
    if (index.name !== "_id_") await collection.dropIndex(index.name);
  }
}

async function createIndexes(collection, name) {
  for (const { key, options } of INDEXES[name]) await collection.createIndex(key, options);
}

await withDatabase(async (db) => {
  const before = new Map();
  const names = [...new Set(cases.map((c) => c.collection))];

  for (const name of names) await dropSecondaryIndexes(db.collection(name));
  for (const item of cases) before.set(item, await measure(db.collection(item.collection), item.run));

  for (const name of names) await createIndexes(db.collection(name), name);
  for (const item of cases) {
    const after = await measure(db.collection(item.collection), item.run);
    console.log(`\n=== ${item.screen} · índice ${item.index}`);
    console.log(`    ${item.description}`);
    console.table({ "ANTES (sin índice)": before.get(item), "DESPUÉS (con índice)": after });
  }

  console.log("\nÍndices finales:");
  for (const name of names) {
    console.log(`  ${name}: ${(await db.collection(name).indexes()).map((i) => i.name).join(", ")}`);
  }
});
