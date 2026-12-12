// Validaciones $jsonSchema de las colecciones del caso de uso principal de Fixly.
// MongoDB las aplica en el servidor: cualquier insert/update que no cumpla se rechaza
// (validationAction "error"), venga de la API, de Compass o de un script.

export const AREAS = ["Aseo", "TI", "Mantenimiento", "Construcción"];
export const ROLES = ["member", "manager", "admin"];
export const URGENCIES = ["low", "medium", "high"];
export const STATUSES = ["new", "in_progress", "awaiting_review", "approved", "declined"];
export const MODERATION_STATUSES = ["pending", "approved", "declined"];
export const HISTORY_EVENTS = [
  "created",
  "moderation_approved",
  "moderation_declined",
  "accepted",
  "released",
  "reassigned",
  "resolved",
  "closure_approved",
  "closure_rejected",
];

const timestamps = {
  createdAt: { bsonType: "date", description: "Fecha de creación (tipo date, no texto)" },
  updatedAt: { bsonType: "date", description: "Fecha de la última modificación" },
  __v: { bsonType: "number", description: "Versión interna de Mongoose" },
};

// ---------------------------------------------------------------- users
export const usersSchema = {
  bsonType: "object",
  title: "Usuario de Fixly (miembro, encargado o administrador)",
  required: ["name", "email", "passwordHash", "role", "createdAt", "updatedAt"],
  additionalProperties: false,
  properties: {
    _id: { bsonType: "objectId" },
    name: { bsonType: "string", minLength: 2, maxLength: 80 },
    email: {
      bsonType: "string",
      maxLength: 254,
      pattern: "^[a-z0-9._%+-]+@[a-z0-9.-]+\\.[a-z]{2,}$",
      description: "Correo en minúsculas; único (índice único email_1)",
    },
    passwordHash: {
      bsonType: "string",
      pattern: "^\\$2[aby]\\$\\d{2}\\$.{53}$",
      description: "Hash bcrypt; nunca se guarda la contraseña en texto plano",
    },
    role: { enum: ROLES },
    area: { enum: AREAS, description: "Solo encargados: área que atienden" },
    profilePhotoMediaId: {
      bsonType: "objectId",
      description: "Referencia a uploads._id de la foto de perfil privada",
    },
    profilePhotoStatus: { enum: ["pending", "approved", "rejected", "deleting"] },
    profilePhotoReviewDeadline: { bsonType: "date" },
    profilePhotoRejectionReason: { bsonType: "string", maxLength: 200 },
    pushTokens: {
      bsonType: "array",
      uniqueItems: true,
      maxItems: 10,
      items: { bsonType: "string", pattern: "^(Expo|Exponent)PushToken\\[.+\\]$" },
      description: "Tokens Expo de los dispositivos del usuario (embebidos)",
    },
    ...timestamps,
  },
  // Un encargado DEBE tener área; un miembro o admin NO debe tenerla.
  oneOf: [
    { properties: { role: { enum: ["manager"] } }, required: ["area"] },
    { properties: { role: { enum: ["member", "admin"] } }, not: { required: ["area"] } },
  ],
};

// ---------------------------------------------------------------- alerts
const historyEntry = {
  bsonType: "object",
  required: ["type", "at", "actorId", "actorName"],
  additionalProperties: false,
  properties: {
    type: { enum: HISTORY_EVENTS },
    at: { bsonType: "date" },
    actorId: { bsonType: "objectId" },
    actorName: { bsonType: "string", minLength: 1, maxLength: 80 },
    note: { bsonType: "string", maxLength: 200 },
  },
};

export const alertsSchema = {
  bsonType: "object",
  title: "Alerta de avería reportada por un miembro",
  required: [
    "title",
    "description",
    "reporterId",
    "area",
    "urgency",
    "status",
    "moderationStatus",
    "location",
    "building",
    "history",
    "createdAt",
    "updatedAt",
  ],
  additionalProperties: false,
  properties: {
    _id: { bsonType: "objectId" },
    title: { bsonType: "string", minLength: 4, maxLength: 100 },
    description: { bsonType: "string", minLength: 10, maxLength: 2000 },
    reporterId: { bsonType: "objectId", description: "Referencia a users._id (quien reporta)" },
    reporterAnonymized: { bsonType: "bool", description: "El usuario que reportó la alerta fue eliminado y anonimizado" },
    area: { enum: AREAS },
    urgency: { enum: URGENCIES },
    status: { enum: STATUSES },
    moderationStatus: { enum: MODERATION_STATUSES },
    location: { bsonType: "string", minLength: 2, maxLength: 120 },
    building: { bsonType: "string", minLength: 2, maxLength: 120 },
    managerId: { bsonType: "objectId", description: "Referencia a users._id (encargado asignado)" },
    photoMediaId: { bsonType: "objectId", description: "Referencia a uploads._id (foto del reporte)" },
    evidenceMediaId: { bsonType: "objectId", description: "Referencia a uploads._id (evidencia)" },
    history: {
      bsonType: "array",
      minItems: 1,
      maxItems: 50,
      items: historyEntry,
      description: "Bitácora embebida de cambios de estado de la alerta",
    },
    ...timestamps,
  },
  // Reglas de negocio según el estado:
  //  - en atención => debe tener encargado
  //  - resuelta o aprobada => debe tener encargado y evidencia
  anyOf: [
    { properties: { status: { enum: ["new", "declined"] } } },
    { properties: { status: { enum: ["in_progress"] } }, required: ["managerId"] },
    {
      properties: { status: { enum: ["awaiting_review", "approved"] } },
      required: ["managerId", "evidenceMediaId"],
    },
  ],
};

// ---------------------------------------------------------------- uploads
export const uploadsSchema = {
  bsonType: "object",
  title: "Imagen subida (reporte o evidencia) y sus metadatos",
  required: ["uploadedBy", "kind", "filename", "contentType", "size", "createdAt", "updatedAt"],
  additionalProperties: false,
  properties: {
    _id: { bsonType: "objectId" },
    uploadedBy: { bsonType: "objectId", description: "Referencia a users._id" },
    kind: { enum: ["report", "evidence", "profile"] },
    filename: {
      bsonType: "string",
      pattern: "^[0-9a-f-]{36}\\.(jpg|png|webp)$",
      description: "Nombre aleatorio (UUID) del archivo en disco",
    },
    contentType: { enum: ["image/jpeg", "image/png", "image/webp"] },
    size: { bsonType: "int", minimum: 1, maximum: 5242880, description: "Bytes, máximo 5 MB" },
    data: { bsonType: "binData", description: "Bytes de la imagen; opcional para metadatos de prueba heredados" },
    ...timestamps,
  },
};

export const COLLECTIONS = {
  users: usersSchema,
  alerts: alertsSchema,
  uploads: uploadsSchema,
};
