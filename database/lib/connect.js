// Conexión compartida por todos los scripts de database/.
// Lee MONGODB_URI y MONGODB_DB desde el archivo .env de la raíz del repositorio.
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { MongoClient } from "mongodb";

const rootEnv = fileURLToPath(new URL("../../.env", import.meta.url));
dotenv.config({ path: rootEnv, quiet: true });

export async function connect() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      "Falta MONGODB_URI. Copia .env.example a .env en la raíz del repositorio y completa la conexión.",
    );
  }
  // Por defecto se usa una base separada de la que usa la app,
  // para que los datos de prueba nunca se mezclen con los datos reales.
  const dbName = process.env.MONGODB_DB || "fixly_avance";
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 15000 });
  await client.connect();
  const db = client.db(dbName);
  return { client, db, dbName };
}

// Ejecuta una función con la base abierta y siempre cierra la conexión.
export async function withDatabase(task) {
  let client;
  try {
    const connection = await connect();
    client = connection.client;
    console.log(`Base de datos: ${connection.dbName}\n`);
    await task(connection.db);
  } catch (error) {
    console.error("Error:", error.message);
    process.exitCode = 1;
  } finally {
    await client?.close();
  }
}

// Imprime un título y el resultado de una consulta en formato legible.
export function show(title, result) {
  console.log(`\n=== ${title} ===`);
  console.dir(readable(result), { depth: 6, colors: false, breakLength: 110 });
}

// Convierte ObjectId y Date a texto corto, como los muestra mongosh.
class Shell {
  constructor(text) {
    this.text = text;
  }
  [Symbol.for("nodejs.util.inspect.custom")]() {
    return this.text;
  }
}
function readable(value) {
  if (value?._bsontype === "ObjectId") return new Shell(`ObjectId('${value.toHexString()}')`);
  if (value instanceof Date) return new Shell(`ISODate('${value.toISOString()}')`);
  if (Array.isArray(value)) return value.map(readable);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, readable(child)]));
  }
  return value;
}
