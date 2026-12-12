// Índices de Fixly. Cada uno existe porque una pantalla de la app hace una consulta concreta.
// (L1, M1, E1... son los códigos de pantalla de los wireframes en docs/wireframes/)

export const INDEXES = {
  users: [
    {
      key: { email: 1 },
      options: { name: "email_1", unique: true },
      why: "L1 Iniciar sesión y R1 Crear cuenta: buscar usuario por correo e impedir correos duplicados",
    },
    {
      key: { role: 1, area: 1, name: 1 },
      options: { name: "role_1_area_1_name_1" },
      why: "E2 Derivar alerta y Admin Usuarios: buscar encargados por área y listar usuarios ordenados",
    },
    {
      key: { profilePhotoStatus: 1, profilePhotoReviewDeadline: 1 },
      options: { name: "profilePhotoStatus_1_profilePhotoReviewDeadline_1" },
      why: "Admin Usuarios y expiración: revisar fotos pendientes y localizar cuentas con plazo vencido",
    },
  ],
  alerts: [
    {
      key: { reporterId: 1, createdAt: -1 },
      options: { name: "reporterId_1_createdAt_-1" },
      why: "M1 Mis alertas y M4 Perfil y puntos: alertas de un miembro, más recientes primero",
    },
    {
      key: { area: 1, status: 1, createdAt: -1 },
      options: { name: "area_1_status_1_createdAt_-1" },
      why: "E1 Bandeja del encargado: alertas de su área filtradas por estado y ordenadas por fecha",
    },
    {
      key: { moderationStatus: 1, createdAt: -1 },
      options: { name: "moderationStatus_1_createdAt_-1" },
      why: "A1 Moderación: publicaciones pendientes de revisar, más recientes primero",
    },
    {
      key: { status: 1, createdAt: -1 },
      options: { name: "status_1_createdAt_-1" },
      why: "A2 Verificar cierre: alertas resueltas que esperan revisión del administrador",
    },
    {
      key: { managerId: 1, status: 1, createdAt: -1 },
      options: { name: "managerId_1_status_1_createdAt_-1" },
      why: "E3 Bitácora: casos atendidos por un encargado según su estado",
    },
  ],
  uploads: [
    {
      key: { filename: 1 },
      options: { name: "filename_1", unique: true },
      why: "Garantiza que dos imágenes nunca compartan nombre de archivo en disco",
    },
    {
      key: { uploadedBy: 1 },
      options: { name: "uploadedBy_1" },
      why: "Validar que la foto/evidencia que se adjunta pertenece al usuario que la subió",
    },
  ],
};

// Índices antiguos que quedaron redundantes: cada uno es prefijo de un índice compuesto de arriba,
// así que el compuesto ya resuelve las mismas consultas y estos solo ocupan espacio y ralentizan escrituras.
export const REDUNDANT_INDEXES = {
  alerts: ["reporterId_1", "area_1", "status_1", "moderationStatus_1"],
};
