// Datos ficticios para demostrar Fixly; no representan incidentes reales ni sirven como evidencia.
// Los _id son fijos para que el seed sea idempotente (volver a ejecutarlo reemplaza, no duplica).
import { ObjectId } from "mongodb";

const id = (prefix, n) => new ObjectId(`${prefix}${String(n).padStart(24 - prefix.length, "0")}`);
const userId = (n) => id("66a0", n);
const alertId = (n) => id("66b0", n);
const uploadId = (n) => id("66c0", n);
const at = (iso) => new Date(`${iso}-03:00`); // hora de Chile continental (verano)
const addMinutes = (date, minutes) => new Date(date.getTime() + minutes * 60_000);

// ---------------------------------------------------------------- usuarios
// La contraseña se agrega en seed.js como hash bcrypt (nunca texto plano).
export const users = [
  { _id: userId(1), name: "Camila Rojas Henríquez", email: "camila.rojas@fixly.cl", role: "member", createdAt: at("2026-11-02T09:14:00") },
  { _id: userId(2), name: "Matías Fuentes Oyarzo", email: "matias.fuentes@fixly.cl", role: "member", createdAt: at("2026-11-02T11:40:00") },
  { _id: userId(3), name: "Valentina Soto Paredes", email: "valentina.soto@fixly.cl", role: "member", createdAt: at("2026-11-03T08:05:00") },
  { _id: userId(4), name: "Ignacio Pérez Alvarado", email: "ignacio.perez@fixly.cl", role: "member", createdAt: at("2026-11-04T15:22:00") },
  { _id: userId(5), name: "Fernanda Contreras Ruiz", email: "fernanda.contreras@fixly.cl", role: "member", createdAt: at("2026-11-05T10:31:00") },
  { _id: userId(6), name: "Tomás Gallardo Cárdenas", email: "tomas.gallardo@fixly.cl", role: "member", createdAt: at("2026-11-06T17:48:00") },
  { _id: userId(7), name: "Rosa Cárcamo Vera", email: "rosa.carcamo@fixly.cl", role: "manager", area: "Aseo", createdAt: at("2026-11-01T08:00:00") },
  { _id: userId(8), name: "Diego Barrientos Mella", email: "diego.barrientos@fixly.cl", role: "manager", area: "TI", createdAt: at("2026-11-01T08:10:00") },
  { _id: userId(9), name: "Luis Oyarzún Navarro", email: "luis.oyarzun@fixly.cl", role: "manager", area: "Mantenimiento", createdAt: at("2026-11-01T08:20:00") },
  { _id: userId(10), name: "Patricio Vargas Toledo", email: "patricio.vargas@fixly.cl", role: "manager", area: "Construcción", createdAt: at("2026-11-01T08:30:00") },
  { _id: userId(11), name: "Carolina Mansilla Ortiz", email: "carolina.mansilla@fixly.cl", role: "admin", createdAt: at("2026-11-01T07:45:00") },
  { _id: userId(12), name: "Andrés Igor Schwerter", email: "andres.igor@fixly.cl", role: "admin", createdAt: at("2026-11-01T07:50:00") },
].map((user) => ({ ...user, pushTokens: [], updatedAt: user.createdAt }));

const byId = new Map(users.map((user) => [user._id.toHexString(), user]));
const managerOf = Object.fromEntries(users.filter((u) => u.role === "manager").map((u) => [u.area, u]));
const admin = users[10];

// ---------------------------------------------------------------- alertas
// "flow" describe por qué estados pasó la alerta; con eso se arma su historial embebido.
const alertSpecs = [
  { n: 1, title: "Silla sin pernos en laboratorio", description: "La silla del puesto 5 perdió dos pernos del respaldo y se inclina al sentarse. Riesgo de caída.", reporter: 1, area: "Mantenimiento", urgency: "high", location: "Laboratorio de Computación 3, puesto 5", building: "Edificio de Laboratorios", createdAt: "2026-11-10T09:12:00", flow: ["approve", "accept", "resolve", "close"], photo: true },
  { n: 2, title: "Enchufe suelto en sala 201", description: "El enchufe de la pared junto a la pizarra está suelto y se mueve al conectar el notebook.", reporter: 2, area: "TI", urgency: "high", location: "Sala 201", building: "Pabellón de Aulas A", createdAt: "2026-11-27T10:05:00", flow: ["approve"], photo: true },
  { n: 3, title: "Foco quemado en pasillo segundo piso", description: "El foco frente a la sala 214 no enciende desde ayer y el pasillo queda oscuro en la tarde.", reporter: 1, area: "Mantenimiento", urgency: "medium", location: "Pasillo segundo piso, frente a sala 214", building: "Pabellón de Aulas A", createdAt: "2026-11-28T16:40:00", flow: ["approve"] },
  { n: 4, title: "Baño sin papel higiénico", description: "Los tres cubículos del baño de mujeres del primer piso no tienen papel desde la mañana.", reporter: 5, area: "Aseo", urgency: "medium", location: "Baño de mujeres, primer piso", building: "Biblioteca Central", createdAt: "2026-11-25T11:20:00", flow: ["approve", "accept", "resolve"], photo: true },
  { n: 5, title: "Proyector sin señal HDMI", description: "El proyector de la sala 104 enciende pero no detecta señal por HDMI con ningún computador.", reporter: 1, area: "TI", urgency: "high", location: "Sala 104", building: "Pabellón de Aulas B", createdAt: "2026-11-18T08:35:00", flow: ["approve", "accept", "resolve", "close"], photo: true },
  { n: 6, title: "Filtración bajo lavamanos", description: "Hay agua acumulada bajo el segundo lavamanos del baño de hombres; el piso queda resbaloso.", reporter: 4, area: "Mantenimiento", urgency: "high", location: "Baño de hombres, primer piso", building: "Casino Estudiantil", createdAt: "2026-11-21T13:10:00", flow: ["approve", "accept", "resolve", "reject"], photo: true },
  { n: 7, title: "Grieta en muro del gimnasio", description: "Apareció una grieta diagonal de casi un metro en el muro norte, cerca de las graderías.", reporter: 6, area: "Construcción", urgency: "high", location: "Muro norte, junto a graderías", building: "Gimnasio", createdAt: "2026-11-24T18:02:00", flow: ["approve", "accept"], photo: true },
  { n: 8, title: "Basurero desbordado en patio central", description: "El contenedor grande del patio central está lleno y hay bolsas acumuladas alrededor.", reporter: 2, area: "Aseo", urgency: "low", location: "Patio central, junto a la cafetería", building: "Casino Estudiantil", createdAt: "2026-11-14T15:45:00", flow: ["approve", "accept", "resolve", "close"] },
  { n: 9, title: "Wifi intermitente en biblioteca", description: "La red inalámbrica del segundo piso se desconecta cada pocos minutos en la sala de estudio.", reporter: 1, area: "TI", urgency: "medium", location: "Sala de estudio, segundo piso", building: "Biblioteca Central", createdAt: "2026-11-26T12:15:00", flow: ["approve", "accept"] },
  { n: 10, title: "Puerta de sala no cierra", description: "La chapa de la sala 305 está trabada y la puerta no queda cerrada al terminar las clases.", reporter: 5, area: "Mantenimiento", urgency: "low", location: "Sala 305", building: "Pabellón de Aulas B", createdAt: "2026-11-29T09:50:00", flow: [] },
  { n: 11, title: "Baldosas sueltas en entrada", description: "Tres baldosas de la entrada principal están sueltas y se mueven al pisarlas.", reporter: 4, area: "Construcción", urgency: "medium", location: "Acceso principal", building: "Edificio Administrativo", createdAt: "2026-11-29T14:25:00", flow: [], photo: true },
  { n: 12, title: "Mancha en la pared del pasillo", description: "Una mancha de pintura en el pasillo; no es una avería, se reportó por error.", reporter: 6, area: "Construcción", urgency: "low", location: "Pasillo central", building: "Edificio Administrativo", createdAt: "2026-11-20T10:00:00", flow: ["decline"] },
  { n: 13, title: "Derrame de aceite en estacionamiento", description: "Hay una mancha grande de aceite en el estacionamiento de bicicletas y se forma barro.", reporter: 1, area: "Aseo", urgency: "medium", location: "Estacionamiento de bicicletas", building: "Gimnasio", createdAt: "2026-11-12T07:55:00", flow: ["approve", "accept", "resolve", "close"] },
  { n: 14, title: "Teclado dañado en laboratorio", description: "El teclado del puesto 12 tiene varias teclas que no responden, incluida la barra espaciadora.", reporter: 2, area: "TI", urgency: "low", location: "Laboratorio de Computación 1, puesto 12", building: "Edificio de Laboratorios", createdAt: "2026-11-28T11:05:00", flow: ["reassign:TI"], fromArea: "Mantenimiento" },
  { n: 15, title: "Ventana trizada en sala 110", description: "El vidrio de la ventana del fondo tiene una trizadura que crece con el viento.", reporter: 3, area: "Construcción", urgency: "high", location: "Sala 110", building: "Pabellón de Aulas A", createdAt: "2026-11-23T08:20:00", flow: ["approve", "accept", "resolve"], photo: true },
  { n: 16, title: "Calefactor no enciende", description: "El calefactor de la sala de reuniones no enciende; la sala está muy fría en la mañana.", reporter: 6, area: "Mantenimiento", urgency: "medium", location: "Sala de reuniones", building: "Edificio Administrativo", createdAt: "2026-11-30T08:10:00", flow: [] },
  { n: 17, title: "Luz de emergencia sin batería", description: "La luz de emergencia de la escalera norte no enciende al presionar el botón de prueba.", reporter: 2, area: "Mantenimiento", urgency: "high", location: "Escalera norte, segundo piso", building: "Biblioteca Central", createdAt: "2026-11-16T10:30:00", flow: ["approve", "accept", "resolve", "close"], photo: true },
  { n: 18, title: "Casillero con chapa trabada", description: "El casillero 48 no abre con su llave; la chapa gira pero no libera la puerta.", reporter: 1, area: "Mantenimiento", urgency: "low", location: "Pasillo de casilleros, primer piso", building: "Edificio de Laboratorios", createdAt: "2026-11-26T09:00:00", flow: ["approve", "accept", "resolve"] },
  { n: 19, title: "Proyector sin conexión en sala de prueba", description: "El proyector de demostración no recibe señal del equipo de prueba.", reporter: 3, area: "TI", urgency: "high", location: "Sala de prueba 102", building: "Edificio de Pruebas", createdAt: "2026-12-01T10:10:00", flow: ["approve", "accept"] },
  { n: 20, title: "Fuga bajo lavamanos de prueba", description: "Se observa una fuga simulada bajo el lavamanos instalado para la demostración.", reporter: 5, area: "Mantenimiento", urgency: "medium", location: "Baño de prueba 1", building: "Edificio de Pruebas", createdAt: "2026-12-02T11:20:00", flow: ["approve"] },
  { n: 21, title: "Contenedor lleno en patio de prueba", description: "El contenedor de utilería aparece lleno en el escenario de demostración.", reporter: 1, area: "Aseo", urgency: "low", location: "Patio de prueba", building: "Edificio de Pruebas", createdAt: "2026-12-03T09:30:00", flow: [] },
  { n: 22, title: "Baranda suelta en escalera de prueba", description: "Incidente ficticio para ensayar el rechazo de un reporte durante la moderación.", reporter: 4, area: "Construcción", urgency: "high", location: "Escalera de prueba", building: "Edificio de Pruebas", createdAt: "2026-12-04T14:00:00", flow: ["decline"] },
  { n: 23, title: "Wifi intermitente en sala de prueba", description: "La red aislada del entorno de demostración se desconecta de forma intermitente.", reporter: 2, area: "TI", urgency: "medium", location: "Sala de prueba 204", building: "Edificio de Pruebas", createdAt: "2026-12-05T08:40:00", flow: ["approve"] },
  { n: 24, title: "Silla inestable en puesto de prueba", description: "Silla de utilería usada para demostrar la asignación al área de mantenimiento.", reporter: 6, area: "Mantenimiento", urgency: "low", location: "Puesto de prueba 5", building: "Edificio de Pruebas", createdAt: "2026-12-06T12:15:00", flow: ["approve", "accept"] },
  { n: 25, title: "Dispensador vacío en baño de prueba", description: "El dispensador de utilería se muestra vacío en el escenario de demostración.", reporter: 5, area: "Aseo", urgency: "medium", location: "Baño de prueba 2", building: "Edificio de Pruebas", createdAt: "2026-12-07T10:05:00", flow: ["approve", "accept"] },
  { n: 26, title: "Ventana atascada en sala de prueba", description: "Ventana de utilería bloqueada para practicar la creación de una alerta.", reporter: 3, area: "Construcción", urgency: "medium", location: "Sala de prueba 110", building: "Edificio de Pruebas", createdAt: "2026-12-08T08:15:00", flow: [] },
  { n: 27, title: "Luz apagada en pasillo de prueba", description: "La luminaria de utilería está desconectada como parte del caso ficticio.", reporter: 1, area: "Mantenimiento", urgency: "low", location: "Pasillo de prueba", building: "Edificio de Pruebas", createdAt: "2026-12-08T13:15:00", flow: ["approve"] },
];

export const uploads = [];
let uploadCounter = 0;
const newUpload = (uploadedBy, kind, createdAt, contentType = "image/jpeg") => {
  uploadCounter += 1;
  const upload = {
    _id: uploadId(uploadCounter),
    uploadedBy,
    kind,
    filename: `${String(uploadCounter).padStart(8, "0")}-6f2a-4c1e-9b7d-${String(uploadCounter).padStart(12, "0")}.${contentType === "image/png" ? "png" : "jpg"}`,
    contentType,
    size: 180_000 + uploadCounter * 23_417,
    createdAt,
    updatedAt: createdAt,
  };
  uploads.push(upload);
  return upload._id;
};

const event = (type, date, actor, note) => ({
  type,
  at: date,
  actorId: actor._id,
  actorName: actor.name,
  ...(note ? { note } : {}),
});

export const alerts = alertSpecs.map((spec) => {
  const reporter = byId.get(userId(spec.reporter).toHexString());
  const createdAt = at(spec.createdAt);
  const manager = managerOf[spec.area];
  const alert = {
    _id: alertId(spec.n),
    title: `[SIMULADO] ${spec.title}`,
    description: `Caso ficticio de demostración; no corresponde a un incidente real. ${spec.description}`,
    reporterId: reporter._id,
    area: spec.area,
    urgency: spec.urgency,
    status: "new",
    moderationStatus: "pending",
    location: spec.location,
    building: spec.building,
    history: [event("created", createdAt, reporter)],
    createdAt,
  };
  if (spec.photo) {
    alert.photoMediaId = newUpload(reporter._id, "report", addMinutes(createdAt, -1), spec.n % 4 === 0 ? "image/png" : "image/jpeg");
  }

  let clock = createdAt;
  for (const step of spec.flow) {
    if (step === "approve") {
      clock = addMinutes(clock, 35);
      alert.moderationStatus = "approved";
      alert.history.push(event("moderation_approved", clock, admin));
    } else if (step === "decline") {
      clock = addMinutes(clock, 50);
      alert.moderationStatus = "declined";
      alert.status = "declined";
      alert.history.push(event("moderation_declined", clock, admin, "No corresponde a una avería."));
    } else if (step === "accept") {
      clock = addMinutes(clock, 95);
      alert.status = "in_progress";
      alert.managerId = manager._id;
      alert.history.push(event("accepted", clock, manager));
    } else if (step === "resolve") {
      clock = addMinutes(clock, 60 * 22);
      alert.status = "awaiting_review";
      alert.evidenceMediaId = newUpload(manager._id, "evidence", addMinutes(clock, -2));
      alert.history.push(event("resolved", clock, manager));
    } else if (step === "close") {
      clock = addMinutes(clock, 60 * 5);
      alert.status = "approved";
      alert.history.push(event("closure_approved", clock, admin));
    } else if (step === "reject") {
      clock = addMinutes(clock, 60 * 4);
      alert.status = "in_progress";
      alert.history.push(event("closure_rejected", clock, admin, "La evidencia no muestra el lavamanos reparado."));
    } else if (step.startsWith("reassign:")) {
      clock = addMinutes(clock, 40);
      alert.history.push(event("reassigned", clock, managerOf[spec.fromArea], `Derivada de ${spec.fromArea} a ${spec.area}`));
    }
  }
  alert.updatedAt = clock;
  return alert;
});
