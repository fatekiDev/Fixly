import "dotenv/config";
import { randomBytes } from "node:crypto";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import mongoose from "mongoose";
import { getConfig } from "../src/config/env.js";
import { User } from "../src/models/User.js";

const validRoles = ["member", "manager", "admin"];
const validAreas = ["Aseo", "TI", "Mantenimiento", "Construcción"];
const environmentKeys = [
  "NEW_USER_NAME",
  "NEW_USER_EMAIL",
  "NEW_USER_PASSWORD",
  "NEW_USER_ROLE",
  "NEW_USER_AREA",
];
const useEnvironment = environmentKeys.some((key) => process.env[key]);

async function promptForUser() {
  if (!stdin.isTTY || !stdout.isTTY) {
    throw new Error(
      "Ejecuta npm run create-user en una terminal interactiva o configura las variables NEW_USER_*.",
    );
  }

  const prompt = createInterface({ input: stdin, output: stdout });
  try {
    const name = (await prompt.question("Nombre para mostrar: ")).trim();
    const email = (await prompt.question("Correo para iniciar sesión: "))
      .trim()
      .toLowerCase();
    const role = (await prompt.question("Rol (manager/admin): "))
      .trim()
      .toLowerCase();
    const area =
      role === "manager"
        ? (await prompt.question(
            `Área (${validAreas.join(", ")}): `,
          )).trim()
        : undefined;

    return {
      name,
      email,
      role,
      area,
      password: randomBytes(18).toString("base64url"),
      generatedPassword: true,
    };
  } finally {
    prompt.close();
  }
}

function userFromEnvironment() {
  return {
    name: process.env.NEW_USER_NAME?.trim(),
    email: process.env.NEW_USER_EMAIL?.trim().toLowerCase(),
    password: process.env.NEW_USER_PASSWORD,
    role: process.env.NEW_USER_ROLE,
    area: process.env.NEW_USER_AREA,
    generatedPassword: false,
  };
}

function validateUser(user) {
  if (
    !user.name ||
    !user.email ||
    !user.password ||
    Buffer.byteLength(user.password, "utf8") > 72 ||
    user.password.length < 8 ||
    !validRoles.includes(user.role)
  ) {
    throw new Error(
      "Indica nombre, correo, rol válido y una contraseña de 8 a 72 bytes.",
    );
  }
  if (user.role === "manager" && !validAreas.includes(user.area)) {
    throw new Error("El área indicada no es válida para un encargado.");
  }
}

const user = useEnvironment
  ? userFromEnvironment()
  : await promptForUser();

try {
  validateUser(user);
  const { mongodbUri } = getConfig();
  await mongoose.connect(mongodbUri);
  await User.create({
    name: user.name,
    email: user.email,
    passwordHash: user.password,
    role: user.role,
    ...(user.role === "manager" ? { area: user.area } : {}),
  });
  console.log(`Cuenta ${user.email} creada con rol ${user.role}.`);
  if (user.generatedPassword) {
    console.log(`Contraseña temporal (guárdala ahora): ${user.password}`);
  }
} catch (error) {
  console.error("No se pudo crear el usuario:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
