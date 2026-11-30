// Crea las colecciones con su validación $jsonSchema (o la actualiza si ya existen)
// y crea los índices. Se puede ejecutar todas las veces que se quiera.
//
//   npm run schema
import { withDatabase } from "../lib/connect.js";
import { COLLECTIONS } from "./collections.js";
import { INDEXES, REDUNDANT_INDEXES } from "./indexes.js";

await withDatabase(async (db) => {
  const current = new Map((await db.listCollections().toArray()).map((c) => [c.name, c.options ?? {}]));
  const existing = new Set(current.keys());

  for (const [name, schema] of Object.entries(COLLECTIONS)) {
    const validation = {
      validator: { $jsonSchema: schema },
      validationLevel: "strict", // valida todos los insert y update
      validationAction: "error", // rechaza (no solo advierte) los documentos inválidos
    };

    const options = current.get(name);
    const alreadyApplied =
      options &&
      JSON.stringify(options.validator) === JSON.stringify(validation.validator) &&
      options.validationLevel === validation.validationLevel &&
      options.validationAction === validation.validationAction;

    if (alreadyApplied) {
      console.log(`✔ ${name}: la validación ya estaba aplicada y no cambió`);
    } else if (existing.has(name)) {
      try {
        await db.command({ collMod: name, ...validation });
        console.log(`✔ ${name}: validación actualizada (collMod)`);
      } catch (error) {
        // collMod requiere el rol dbAdmin. Si el usuario no lo tiene y la colección está vacía,
        // se puede recrear con la validación (createCollection solo requiere readWrite).
        const empty = (await db.collection(name).estimatedDocumentCount()) === 0;
        const unauthorized = error.code === 13 || /not (allowed|authorized)/i.test(error.message);
        if (!unauthorized || !empty) throw error;
        await db.collection(name).drop();
        await db.createCollection(name, validation);
        console.log(`✔ ${name}: colección vacía recreada con validación (sin permiso collMod)`);
      }
    } else {
      await db.createCollection(name, validation);
      console.log(`✔ ${name}: colección creada con validación`);
    }

    // Documentos que ya existían y no cumplen el esquema (deben corregirse o migrarse).
    const invalid = await db.collection(name).countDocuments({ $nor: [{ $jsonSchema: schema }] });
    if (invalid > 0) {
      console.log(`  ⚠ ${invalid} documento(s) existentes no cumplen el esquema de ${name}`);
    }

    for (const indexName of REDUNDANT_INDEXES[name] ?? []) {
      const indexes = await db.collection(name).indexes();
      if (indexes.some((index) => index.name === indexName)) {
        await db.collection(name).dropIndex(indexName);
        console.log(`  - índice redundante eliminado: ${indexName}`);
      }
    }

    for (const { key, options } of INDEXES[name] ?? []) {
      await db.collection(name).createIndex(key, options);
      console.log(`  + índice ${options.name}${options.unique ? " (único)" : ""}`);
    }
  }
});
