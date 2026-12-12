# Fixly · Avance de la base de datos NoSQL (Trabajo 3)

**Asignatura:** Bases de Datos Avanzadas · **Proyecto:** Fixly, app móvil para reportar y gestionar averías en instituciones · **Autor:** Benjamin Concha

Fixly conecta a quien **detecta** una avería (miembro) con quien la **resuelve** (encargado del área) y con quien **verifica** (administrador). El caso de uso principal es el ciclo de vida de una alerta:

```
Miembro publica alerta (foto, lugar, área, urgencia)
   → Admin modera la publicación
   → Encargado del área la acepta, la resuelve y sube evidencia
   → Admin aprueba el cierre → el miembro gana +10 puntos
```

Las cuentas nuevas de miembros adjuntan una foto de perfil que administración revisa manualmente. Mientras esté pendiente o rechazada, la API limita la cuenta al perfil; tras un rechazo hay 7 días para reemplazar la foto. Si vence el plazo, se elimina la cuenta y se anonimizan las referencias de sus alertas.

Todo lo que se ejecuta en la base está en [`database/`](../database/):

```
database/
├── schema/   collections.js (validaciones $jsonSchema) · indexes.js · apply-schema.js · invalid-insert.js
├── seed/     data.js (datos de prueba) · seed.js (carga idempotente)
├── queries/  screen-queries.js (CRUD por pantalla) · aggregations.js · indexes.js (explain antes/después)
├── lib/      connect.js (conexión común, lee el .env de la raíz)
└── tools/    render_captures.py (convierte la salida de los scripts en las capturas de docs/img/)
```

---

## 1. Motor elegido y justificación

**Motor: MongoDB Atlas** (cluster M0), accedido desde la API Node.js + Express de Fixly con Mongoose, y desde los scripts de `database/` con el driver oficial `mongodb`.

Por qué MongoDB para **este** problema:

| Necesidad de Fixly | Cómo la resuelve MongoDB |
|---|---|
| **La pantalla más usada es un detalle de alerta** (M3 para el miembro, E2 para el encargado, A2 para el admin) que muestra la alerta y **toda su línea de tiempo** (publicada → moderada → aceptada → resuelta → cierre). | El historial va **embebido** dentro del documento de la alerta: la pantalla se arma con **una sola lectura por `_id`**, sin joins. |
| Las listas (M1 Mis alertas, E1 Bandeja, A1 Moderación) filtran siempre por **un campo + estado + fecha**. | Índices compuestos (`area + status + createdAt`, `reporterId + createdAt`) resuelven filtro **y** orden sin ordenar en memoria (ver §5). |
| El historial de cada alerta crece con un número **variable** de eventos (una alerta puede ser derivada de área, liberada o tener un cierre rechazado y volver a trabajo). | Un arreglo de subdocumentos con `$push` es natural; no hay que definir columnas para cada evento posible. |
| La API ya trabaja en JSON con el teléfono (React Native). | El documento BSON se transforma 1:1 en el JSON que consume la app y en los **tipos de TypeScript** (`mobile/src/types/alerts.ts`). |
| Proyecto académico con despliegue simple y gratuito. | Atlas M0 entrega réplica de 3 nodos, respaldo y acceso desde cualquier red sin administrar un servidor. |

**Comparación concreta con una base relacional (PostgreSQL):** la pantalla *M3 Detalle de alerta* en un modelo relacional necesitaría las tablas `alerts`, `alert_events` (una fila por evento) y `users`, y la consulta sería:

```sql
SELECT a.*, e.type, e.at, u.name
FROM alerts a
JOIN alert_events e ON e.alert_id = a.id
JOIN users u        ON u.id = e.actor_id
WHERE a.id = $1
ORDER BY e.at;
```

Es decir, **dos JOIN y N filas repetidas** con los datos de la alerta para dibujar una sola pantalla. En Fixly la misma pantalla es `db.alerts.findOne({ _id })`: el historial y el nombre de quién hizo cada paso ya vienen dentro del documento. Donde sí conviene la relación (usuarios que cambian de nombre, fotos con control de acceso) se usa referencia por `_id` (ver §3).

Uso sin señal / tiempo real: Fixly se usa dentro de edificios con buena cobertura Wi-Fi institucional y la información crítica llega por **notificaciones push**, por lo que no se eligió Firestore por su modo offline; la prioridad fue la consulta flexible y las agregaciones (estadísticas de la bitácora, puntos), que MongoDB resuelve en el servidor con su *aggregation pipeline*.

---

## 2. Modelo de datos

Tres colecciones del caso de uso principal: **`users`**, **`alerts`** y **`uploads`**.

### Diagrama de colecciones y relaciones

```mermaid
erDiagram
    USERS ||--o{ ALERTS : "reporta (reporterId)"
    USERS ||--o{ ALERTS : "atiende (managerId)"
    USERS ||--o{ UPLOADS : "sube (uploadedBy)"
    ALERTS }o--o| UPLOADS : "foto (photoMediaId)"
    ALERTS }o--o| UPLOADS : "evidencia (evidenceMediaId)"
    ALERTS ||--|{ HISTORY : "embebe history[]"
    USERS ||--o{ PUSHTOKENS : "embebe pushTokens[]"

    USERS {
        ObjectId _id
        string name
        string email "único"
        string passwordHash "bcrypt"
        string role "member | manager | admin"
        string area "solo encargados"
        ObjectId profilePhotoMediaId "ref uploads, foto privada"
        string profilePhotoStatus "pending | approved | rejected | deleting"
        date profilePhotoReviewDeadline
        string profilePhotoRejectionReason
        array pushTokens "EMBEBIDO"
        date createdAt
        date updatedAt
    }
    ALERTS {
        ObjectId _id
        string title
        string description
        ObjectId reporterId "ref users"
        ObjectId managerId "ref users"
        string area "Aseo | TI | Mantenimiento | Construcción"
        string urgency "low | medium | high"
        string status "new | in_progress | awaiting_review | approved | declined"
        string moderationStatus "pending | approved | declined"
        string location
        string building
        ObjectId photoMediaId "ref uploads"
        ObjectId evidenceMediaId "ref uploads"
        array history "EMBEBIDO"
        date createdAt
        date updatedAt
    }
    HISTORY {
        string type
        date at
        ObjectId actorId
        string actorName "copia del nombre"
        string note
    }
    UPLOADS {
        ObjectId _id
        ObjectId uploadedBy "ref users"
        string kind "report | evidence | profile"
        string filename "único"
        string contentType
        int size
        date createdAt
    }
    PUSHTOKENS {
        string token "ExponentPushToken[...]"
    }
```

Leyenda: `||--o{` referencia por `_id` entre colecciones; `HISTORY` y `PUSHTOKENS` **no son colecciones**, son arreglos embebidos dentro del documento padre.

### Documento de ejemplo por colección

Documentos reales de la base `fixly_avance` (formato Extended JSON: `$oid` es un `ObjectId` y `$date` es una **fecha BSON**, no texto).

**`users`** — un encargado del área de Mantenimiento:

```json
{
  "_id": { "$oid": "66a000000000000000000009" },
  "name": "Luis Oyarzún Navarro",
  "email": "luis.oyarzun@fixly.cl",
  "passwordHash": "$2b$10$dcbTP.zQ6Vk.o.V7qKXSKO0JTi5QBsnyb67E5p0qhoyeUpdn2sMyC",
  "role": "manager",
  "area": "Mantenimiento",
  "pushTokens": [],
  "createdAt": { "$date": "2026-11-01T11:20:00Z" },
  "updatedAt": { "$date": "2026-11-01T11:20:00Z" }
}
```

**`alerts`** — una alerta cuyo cierre fue rechazado y volvió a trabajo (se ve el historial embebido completo):

```json
{
  "_id": { "$oid": "66b000000000000000000006" },
  "title": "Filtración bajo lavamanos",
  "description": "Hay agua acumulada bajo el segundo lavamanos del baño de hombres; el piso queda resbaloso.",
  "reporterId": { "$oid": "66a000000000000000000004" },
  "managerId": { "$oid": "66a000000000000000000009" },
  "area": "Mantenimiento",
  "urgency": "high",
  "status": "in_progress",
  "moderationStatus": "approved",
  "location": "Baño de hombres, primer piso",
  "building": "Casino Estudiantil",
  "photoMediaId": { "$oid": "66c000000000000000000008" },
  "evidenceMediaId": { "$oid": "66c000000000000000000009" },
  "history": [
    { "type": "created",             "at": { "$date": "2026-11-21T16:10:00Z" }, "actorId": { "$oid": "66a000000000000000000004" }, "actorName": "Ignacio Pérez Alvarado" },
    { "type": "moderation_approved", "at": { "$date": "2026-11-21T16:45:00Z" }, "actorId": { "$oid": "66a000000000000000000011" }, "actorName": "Carolina Mansilla Ortiz" },
    { "type": "accepted",            "at": { "$date": "2026-11-21T18:20:00Z" }, "actorId": { "$oid": "66a000000000000000000009" }, "actorName": "Luis Oyarzún Navarro" },
    { "type": "resolved",            "at": { "$date": "2026-11-22T16:20:00Z" }, "actorId": { "$oid": "66a000000000000000000009" }, "actorName": "Luis Oyarzún Navarro" },
    { "type": "closure_rejected",    "at": { "$date": "2026-11-22T20:20:00Z" }, "actorId": { "$oid": "66a000000000000000000011" }, "actorName": "Carolina Mansilla Ortiz",
      "note": "La evidencia no muestra el lavamanos reparado." }
  ],
  "createdAt": { "$date": "2026-11-21T16:10:00Z" },
  "updatedAt": { "$date": "2026-11-22T20:20:00Z" }
}
```

**`uploads`** — metadatos de la foto de evidencia subida por el encargado:

```json
{
  "_id": { "$oid": "66c000000000000000000009" },
  "uploadedBy": { "$oid": "66a000000000000000000009" },
  "kind": "evidence",
  "filename": "00000009-6f2a-4c1e-9b7d-000000000009.jpg",
  "contentType": "image/jpeg",
  "size": 390753,
  "createdAt": { "$date": "2026-11-22T16:18:00Z" },
  "updatedAt": { "$date": "2026-11-22T16:18:00Z" }
}
```

### Validación en la base ($jsonSchema)

Cada colección se crea con un validador `$jsonSchema` (`validationLevel: "strict"`, `validationAction: "error"`) definido en [`database/schema/collections.js`](../database/schema/collections.js). La validación la aplica **MongoDB**, no solo la API: un documento inválido se rechaza venga de la app, de Compass o de un script.

| Colección | Campos obligatorios | Tipos y valores permitidos | Reglas de negocio |
|---|---|---|---|
| `users` | name, email, passwordHash, role, createdAt, updatedAt | `email` con patrón en minúsculas; `passwordHash` debe ser un hash bcrypt (`^\$2[aby]\$...`); `role` ∈ {member, manager, admin}; `area` ∈ 4 áreas; foto y estado de revisión opcionales para cuentas exentas; fechas `date` | `oneOf`: un **encargado debe tener área** y un miembro/admin **no** debe tenerla |
| `alerts` | title, description, reporterId, area, urgency, status, moderationStatus, location, building, history, createdAt, updatedAt | largos mínimos/máximos (título 4–100, descripción 10–2000); enums de área, urgencia, estado y moderación; referencias `objectId`; `history` con 1 a 50 eventos tipados | `anyOf`: una alerta **en atención debe tener encargado**; una **resuelta o aprobada debe tener encargado y evidencia** |
| `uploads` | uploadedBy, kind, filename, contentType, size, createdAt, updatedAt | `kind` ∈ {report, evidence, profile}; `contentType` ∈ {jpeg, png, webp}; `size` entero entre 1 B y 5 MB; `filename` con formato UUID; `data` binario opcional para imágenes heredadas/de prueba | Las fotos `profile` solo las ve su dueño o administración |

`uploads.data` es un campo BSON `binData` opcional para conservar los bytes de las imágenes junto a sus metadatos; la API solo lo selecciona al servir una imagen autorizada. El límite de 5 MB lo aplica el middleware de subida.

`additionalProperties: false` en las tres colecciones: no se pueden colar campos no definidos.

**Prueba de rechazo** (`npm run schema:invalid`): se intentan cuatro inserciones inválidas (fecha guardada como texto, urgencia inexistente, alerta en atención sin encargado, encargado sin área con contraseña en texto plano, archivo PDF de 9 MB). MongoDB rechaza las cuatro con el error **121 `Document failed validation`** e indica qué regla falló:

![Inserciones inválidas rechazadas](img/schema-invalid.png)

Las reglas se repiten en la app como **mensajes de error en los formularios** (por ejemplo, *M2 Nueva alerta* pide título de 4+ caracteres, descripción de 10+ y lugar/edificio), así el usuario ve el error antes de que llegue a la base.

---

## 3. Decisiones de modelado: qué se embebe y qué se referencia

La regla usada fue: **embeber lo que se lee siempre junto al padre y no tiene vida propia; referenciar lo que es compartido, cambia por su cuenta o tiene control de acceso propio.**

| Dato | Decisión | Por qué (según cómo lo leen las pantallas) |
|---|---|---|
| **Historial de la alerta** (`alerts.history[]`) | **Embebido** | Las pantallas de detalle (M3, E2, A2) siempre muestran la alerta **con** su línea de tiempo. Embebido = una sola lectura. Es acotado (un flujo normal tiene 4–6 eventos; el esquema limita a 50, lejos del máximo de 16 MB por documento) y **nunca se consulta sin su alerta**. Se modifica atómicamente con la misma operación que cambia el estado (`$set` + `$push` en un solo `updateOne`), así el estado y su historial no pueden quedar desalineados. |
| **Nombre de quien hizo cada paso** (`history[].actorName`) | **Copia embebida** (patrón *referencia extendida*) | Es un registro histórico: debe mostrar quién lo hizo **en ese momento**. Guardar el nombre evita un `$lookup` por evento al dibujar la línea de tiempo. Se guarda también `actorId` por si se necesita el usuario completo. |
| **Tokens push del usuario** (`users.pushTokens[]`) | **Embebido** | Son pocos (uno por dispositivo, máximo 10), pertenecen solo a ese usuario y se leen junto a él al enviar una notificación. `$addToSet` / `$pull` evitan duplicados. |
| **Quién reporta y quién atiende** (`alerts.reporterId`, `alerts.managerId`) | **Referencia** a `users` | Un usuario participa en **muchas** alertas (relación 1:N sin límite). Si se embebiera el usuario completo habría que actualizar cientos de documentos al cambiar su nombre, y se duplicarían datos sensibles (correo, hash). Las listas solo necesitan el `_id` para filtrar (`reporterId = yo`); el nombre se une con `$lookup`/`populate` solo en el detalle. |
| **Foto y evidencia** (`alerts.photoMediaId`, `evidenceMediaId`) | **Referencia** a `uploads` | La imagen tiene **permisos propios** (la API revisa dueño/encargado/admin antes de entregarla), existe antes que la alerta (se sube primero y luego se asocia) y la lista de alertas no la necesita. Embeber los metadatos obligaría a traerlos en cada listado. |
| **Foto de perfil** (`users.profilePhotoMediaId`) | **Referencia** a `uploads` | Tiene acceso privado (dueño/admin), se reemplaza sin duplicar bytes y se elimina junto a la cuenta si vence un rechazo. |
| **Áreas** (`Aseo`, `TI`, `Mantenimiento`, `Construcción`) | **Valor embebido validado por enum** | Son un catálogo pequeño y estable; un `enum` en el `$jsonSchema` las valida sin necesitar una colección y un `$lookup`. |

Así el modelo **no copia tablas relacionales**: lo que en SQL serían las tablas `alert_events` y `push_tokens` vive dentro de su documento padre, y solo se referencia donde la relación es realmente N:M o tiene vida propia.

### Colecciones de módulos futuros (solo descritas)

- **`institutions`**: para escalar Fixly a otras instituciones (`name`, `domain`, `areas[]` configurables). `users` y `alerts` tendrían un `institutionId` y todos los índices compuestos empezarían por ese campo.
- **`rewards`**: canje de puntos por beneficios (`title`, `cost`, `stock`), con los canjes embebidos en el usuario o en una colección `redemptions` si crecen sin límite.

---

## 4. Consultas

Las consultas están en [`database/queries/screen-queries.js`](../database/queries/screen-queries.js) (CRUD) y [`database/queries/aggregations.js`](../database/queries/aggregations.js) (agregaciones). Los códigos de pantalla son los de los [wireframes](wireframes/). La misma consulta la ejecuta la API (`backend/src/controllers/alertController.js`) cuando el teléfono abre esa pantalla.

### Lectura (listar y detalle por id), con filtros y orden

| Pantalla | Consulta | Resultado |
|---|---|---|
| **L1 Iniciar sesión** | `users.findOne({ email })` (índice único) | ![](img/queries-01-l1-iniciar-sesion-findone-por-correo.png) |
| **M1 Mis alertas** · filtro *Todas* | `alerts.find({ reporterId }).sort({ createdAt: -1 })` | ![](img/queries-02-m1-mis-alertas-filtro-todas-mas-recientes-primero.png) |
| **M1 Mis alertas** · filtro *Resueltas* | `alerts.find({ reporterId, status: { $in: ["awaiting_review","approved"] } }).sort({ createdAt: -1 })` | ![](img/queries-03-m1-mis-alertas-filtro-resueltas.png) |
| **M3 Detalle** (por `_id`) | `aggregate([$match _id, $lookup users (reportante), $lookup users (encargado)])` — el historial ya viene embebido | ![](img/queries-04-m3-detalle-de-alerta-por-id-con-lookup-a-users.png) |
| **E1 Bandeja** · *Nuevas* ordenadas por urgencia | `$match { area, status: "new" }` → `$set urgencyRank` (`$indexOfArray` alta/media/baja) → `$sort { urgencyRank, createdAt: -1 }` | ![](img/queries-05-e1-bandeja-area-mantenimiento-filtro-nuevas-orden-por-urgenc.png) |
| **E1 Bandeja** · *En atención* | `alerts.find({ area, status: "in_progress", managerId }).sort({ createdAt: -1 })` | ![](img/queries-06-e1-bandeja-filtro-en-atencion-del-encargado-mas-recientes-pr.png) |
| **E3 Bitácora** · casos | `alerts.find({ managerId, status: { $in: [...] } }).sort({ createdAt: -1 })` | ![](img/queries-07-e3-bitacora-casos-resueltos-por-el-encargado.png) |
| **A1 Moderación** | `alerts.find({ moderationStatus: "pending" }).sort({ createdAt: -1 })` | ![](img/queries-08-a1-moderacion-publicaciones-pendientes.png) |
| **A2 Verificar cierre** | `alerts.find({ status: "awaiting_review" }).sort({ createdAt: -1 })` | ![](img/queries-09-a2-verificar-cierre-cierres-pendientes.png) |
| **Admin Usuarios** | `users.find({}, { name, email, role, area, profilePhotoMediaId, profilePhotoStatus, profilePhotoReviewDeadline, profilePhotoRejectionReason }).sort({ role: 1, area: 1, name: 1 })` (sin hash ni tokens) | ![](img/queries-10-admin-usuarios-listado-ordenado-por-rol-area-y-nombre.png) |

### Escritura (crear, actualizar, eliminar)

El script crea sus propios documentos, recorre el flujo completo y al final los borra, así puede ejecutarse muchas veces sin alterar el seed.

| Pantalla | Operación | Resultado |
|---|---|---|
| **R1 Crear cuenta** | `uploads.insertOne(foto profile)` + `users.insertOne({ ..., passwordHash: bcrypt, role: "member", profilePhotoStatus: "pending" })` | ![](img/queries-11-r1-crear-cuenta-insertone-en-users.png) |
| **Admin Usuarios** · foto de perfil | Actualizar `profilePhotoStatus`; si se rechaza, guardar motivo y fecha límite de 7 días. Al vencer, borrar usuario/foto y anonimizar alertas e historial | Revisión manual en la API |
| **M2 Nueva alerta** | `alerts.insertOne({ ..., status: "new", moderationStatus: "pending", history: [created] })` | ![](img/queries-12-m2-nueva-alerta-insertone-en-alerts.png) |
| **M3 Retirar alerta** (eliminar) | `alerts.deleteOne({ _id, reporterId, status: "new", moderationStatus: "pending" })` — solo el dueño y solo si nadie la revisó | ![](img/queries-13-m3-retirar-alerta-deleteone-solo-si-sigue-pendiente.png) |
| **A1 Moderación** (aprobar) | `updateOne({ _id, moderationStatus: "pending" }, { $set, $push: { history } })` | ![](img/queries-14-a1-moderacion-updateone-aprobar-publicacion.png) |
| **E2 Aceptar alerta** | `updateOne({ _id, status: "new", area }, { $set: { status: "in_progress", managerId }, $push: { history } })` — la condición `status: "new"` impide que dos encargados tomen la misma alerta | ![](img/queries-15-e2-aceptar-alerta-updateone-con-condicion-de-estado.png) |
| **E2 Resolver** | `uploads.insertOne(evidencia)` + `alerts.updateOne({ status: "in_progress", managerId }, { $set: { status: "awaiting_review", evidenceMediaId }, $push })` | ![](img/queries-16-e2-resolver-alerta-updateone-con-evidencia.png) |
| **A2 Aprobar cierre** | `findOneAndUpdate({ status: "awaiting_review" }, { $set: { status: "approved" }, $push }, { returnDocument: "after" })` | ![](img/queries-17-a2-aprobar-cierre-findoneandupdate-devuelve-el-documento-act.png) |

### Agregaciones ($match, $group, $lookup, $unwind)

| Pantalla | Pipeline | Resultado |
|---|---|---|
| **E3 Bitácora** · estadísticas | `$match { managerId, status ∈ resueltos }` → `$set resolvedAt` (fecha del evento `resolved` del historial con `$filter`) → `$group` (resueltos, aprobados, `$avg` de tiempo) → `$lookup users`. **Reemplaza los números escritos a mano que tenía la app** (24 / 1,8 d / 21); hoy la app los pide a `GET /api/alerts/stats/manager`. | ![](img/aggregations-01-e3-bitacora-estadisticas-del-encargado-match-group.png) |
| **M4 Perfil y puntos** | `$match { reporterId }` → `$group` por estado → `$group` total → puntos = 10 × aprobadas | ![](img/aggregations-02-m4-perfil-y-puntos-puntos-y-alertas-por-estado-match-group.png) |
| **Admin Perfil** · panorama | `$group { area, status }` → `$group area` → `$arrayToObject` | ![](img/aggregations-03-admin-perfil-alertas-por-area-y-estado-group.png) |
| **Admin Usuarios** · ranking | `$match approved` → `$group reporterId` → `$lookup users` → `$unwind` → `$sort` | ![](img/aggregations-04-admin-usuarios-ranking-de-miembros-por-alertas-aprobadas-loo.png) |
| **M3 Seguimiento** | `$match _id` → `$unwind history` (un evento por fila) | ![](img/aggregations-05-m3-seguimiento-historial-embebido-desplegado-con-unwind.png) |

---

## 5. Índices

Definidos en [`database/schema/indexes.js`](../database/schema/indexes.js) y repetidos en los modelos Mongoose de la API, para que la base de la app tenga exactamente los mismos.

| Colección | Índice | Tipo | Consulta que acelera |
|---|---|---|---|
| `users` | `{ email: 1 }` | **único** | L1 Iniciar sesión y R1 Crear cuenta (además impide correos duplicados) |
| `users` | `{ role: 1, area: 1, name: 1 }` | compuesto | E2 Derivar alerta (buscar el encargado de un área) y Admin Usuarios (orden rol/área/nombre) |
| `users` | `{ profilePhotoStatus: 1, profilePhotoReviewDeadline: 1 }` | compuesto | Admin Usuarios y localizar fotos rechazadas cuyo plazo venció |
| `alerts` | `{ reporterId: 1, createdAt: -1 }` | compuesto | M1 Mis alertas y M4 Puntos |
| `alerts` | `{ area: 1, status: 1, createdAt: -1 }` | compuesto | E1 Bandeja del encargado |
| `alerts` | `{ moderationStatus: 1, createdAt: -1 }` | compuesto | A1 Moderación |
| `alerts` | `{ status: 1, createdAt: -1 }` | compuesto | A2 Verificar cierre |
| `alerts` | `{ managerId: 1, status: 1, createdAt: -1 }` | compuesto | E3 Bitácora (casos y estadísticas) |
| `uploads` | `{ filename: 1 }` | **único** | Garantiza un archivo por imagen |
| `uploads` | `{ uploadedBy: 1 }` | simple | Validar que la foto/evidencia que se adjunta es del mismo usuario |

El orden de los campos sigue la regla **igualdad → orden**: primero los campos que se comparan por igualdad (`area`, `status`) y al final el campo por el que se ordena (`createdAt`), así MongoDB devuelve los documentos ya ordenados leyendo el índice.

Además se **eliminaron** cuatro índices simples antiguos (`reporterId_1`, `area_1`, `status_1`, `moderationStatus_1`): cada uno es **prefijo** de un compuesto, que ya resuelve las mismas consultas; mantenerlos solo hacía más lentas las escrituras.

### explain() antes y después

`npm run indexes` borra los índices, ejecuta cada consulta con `explain("executionStats")`, crea los índices y la repite:

![explain antes y después](img/indexes.png)

| Consulta | Antes (sin índice) | Después (con índice) |
|---|---|---|
| L1 login por correo | `COLLSCAN`, 12 documentos examinados | `EXPRESS_IXSCAN(email_1)`, 1 documento |
| E1 Bandeja Mantenimiento/nuevas | `SORT > COLLSCAN`: 18 documentos + orden en memoria | `IXSCAN(area_1_status_1_createdAt_-1)`: solo los documentos devueltos, **sin etapa SORT** |
| M1 Mis alertas | `SORT > COLLSCAN`, 18 documentos | `IXSCAN(reporterId_1_createdAt_-1)`, sin SORT |
| E3 Bitácora | `COLLSCAN`, 18 documentos | `IXSCAN(managerId_1_status_1_createdAt_-1)` |

Con 18 alertas la diferencia en milisegundos es mínima, pero lo importante es **cuánto lee**: sin índice MongoDB recorre la colección completa en cada apertura de la bandeja (crece con cada alerta que se publica en la institución); con índice lee solo las alertas que muestra.

---

## 6. Cómo ejecutarlo

Requisitos: Node.js 20+ y una base MongoDB (Atlas o local con `docker compose up -d` desde `backend/`).

1. **Configurar la conexión.** En la raíz del repositorio:

   ```powershell
   Copy-Item .env.example .env
   ```

   Completar `MONGODB_URI` (por ejemplo `mongodb://127.0.0.1:27017` en local o la cadena `mongodb+srv://...` de Atlas). `MONGODB_DB` queda en `fixly_avance`, una base **separada** de la que usa la app. El `.env` está en `.gitignore`.

2. **Instalar dependencias de los scripts:**

   ```powershell
   cd database
   npm install
   ```

3. **Crear colecciones con validación e índices:** `npm run schema`
   ![](img/schema.png)

4. **Cargar los datos de prueba:** `npm run seed` — 12 usuarios, 27 alertas simuladas y 18 metadatos de imágenes. Cada alerta lleva `[SIMULADO]` en el título y aclara en la descripción que es ficticia; estos datos solo sirven para demostración y no cuentan como evidencia real. Se puede repetir: reemplaza los mismos `_id` y no duplica.
   ![](img/seed-1.png)
   ![](img/seed-2.png)

5. **Índices con explain antes/después:** `npm run indexes`
6. **Consultas CRUD por pantalla:** `npm run queries`
7. **Agregaciones:** `npm run aggregations`
8. **Prueba de rechazo de la validación:** `npm run schema:invalid`

Todo junto: `npm run all`. Para regenerar las capturas: guardar la salida de cada script en `database/output/<nombre>.txt` y ejecutar `python tools/render_captures.py`.

Cuentas de prueba del seed: cualquier correo de `database/seed/data.js` (por ejemplo `camila.rojas@fixly.cl`, `luis.oyarzun@fixly.cl`, `carolina.mansilla@fixly.cl`) con la clave `Fixly.Avance2026`. **Solo existen en `fixly_avance`**.

### Relación con la app (Avance N°2)

La app móvil ya lee y escribe en MongoDB a través de la API (`backend/`), que usa la base **`Fixly`** con **los mismos validadores e índices** (se aplicaron con `MONGODB_DB=Fixly npm run schema`). Esa base contiene los datos creados desde el teléfono; los datos de prueba quedan en `fixly_avance`. Para apuntar la app a los datos de prueba durante una demostración basta con cambiar la base en `MONGODB_URI` del `backend/.env`.

La API guarda los bytes nuevos en `uploads.data` (BSON `binData`) en vez de depender del disco local, para que las imágenes sobrevivan reinicios de un host gratuito con sistema de archivos efímero. Antes de desplegar una versión que guarda el campo, hay que aplicar el esquema actualizado a `Fixly` desde un entorno con permisos de administración de la base.

| Trabajo 3 | Dónde se usa en la app |
|---|---|
| Colecciones y documentos de ejemplo | `mobile/src/types/alerts.ts` y `users.ts` (mismos campos, incluido `history`) |
| Consultas por pantalla | `backend/src/controllers/alertController.js` (rutas `/api/alerts/...`, incluidas `DELETE /api/alerts/:id` y `GET /api/alerts/stats/manager`) |
| Validación | `$jsonSchema` en la base + mensajes de error en *M2 Nueva alerta* |
| Índices | `backend/src/models/*.js` |

---

## 7. Uso de IA generativa

**Herramienta:** Claude Code (modelo Claude Sonnet 5.5, de Anthropic), usado como asistente dentro del repositorio: leyó la rúbrica y el código existente, propuso el modelo, escribió los scripts y los ejecutó contra Atlas. Todas las salidas mostradas en las capturas son de ejecuciones reales.

**Prompts principales:**

1. *"Necesito hacer este Trabajo 3 de Bases de Datos Avanzadas (rúbrica adjunta) sobre mi app Fixly. Que funcione en mi celular con Expo y que, después de implementar la base, no queden datos ficticios en la app sino datos reales. Explícame lo que vamos haciendo."*
2. Decisión sobre los datos demo de Atlas: *"Respaldar y borrar todo"* (se guardó un respaldo JSON local fuera de Git antes de eliminar).

**Qué se revisó y corrigió durante el trabajo:**

| Problema detectado | Corrección |
|---|---|
| El modelo original era **todo referenciado** (alertas → usuarios → imágenes), lo que la rúbrica considera "copiar tablas relacionales". | Se agregó el **historial embebido** `alerts.history[]`, que además alimenta la línea de tiempo del detalle con fechas reales. |
| La app enviaba ubicación **inventada** (`"Ubicación por informar"`, `"Universidad"`) y la bitácora mostraba estadísticas **escritas a mano** (24 / 1,8 d / 21). | *M2 Nueva alerta* ahora pide lugar y edificio; la bitácora usa la agregación real. Se eliminaron los archivos `mockAlerts.ts` / `mockUsers.ts` y el script `seedDemo.js` (cuentas con clave `1234`). |
| Los índices simples antiguos eran redundantes con los compuestos. | Se eliminaron y se documentó la regla de prefijos. |
| `apply-schema.js` falló en Atlas: el usuario de la app no tiene permiso `collMod` (rol `dbAdmin`). | El script detecta si la validación ya está aplicada; si falta permiso y la colección está vacía, la recrea con `createCollection` (que sí permite el rol `readWrite`). |
| La primera versión del script mostraba los `ObjectId` como bytes ilegibles. | Se formatean como `ObjectId('...')` / `ISODate('...')`, igual que `mongosh`. |
| Los datos de prueba iniciales dejaban al encargado con un solo caso y a una miembro con todas sus alertas aprobadas (estadísticas poco representativas). | Se agregaron alertas y se repartieron reportantes para cubrir todos los estados. |
| Riesgo de mezclar datos de prueba con los reales. | Los scripts usan por defecto `fixly_avance` y `seed.js` **se niega** a ejecutarse sobre la base `Fixly`. |

Verificación: pruebas unitarias del backend y la prueba de integración (flujo completo de la API, ahora con historial, retirar alerta y estadísticas) ejecutadas contra una base `fixly_test` con la validación `$jsonSchema` activa; `tsc` y ESLint de la app sin errores.
