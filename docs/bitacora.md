# Bitácora autónoma — Avance N°2

**Proyecto:** Fixly  
**Autor:** Benjamin Concha  
**Fecha de revisión:** 9 de diciembre de 2026
**Estado:** la API y Expo responden en la red local; se verificaron los roles y el flujo de cierre en MongoDB. Falta desplegar la API y completar evidencia adicional.

## 1. Propósito y arquitectura

Fixly permite que un miembro reporte una avería, que un encargado del área la atienda y que administración revise su cierre. La app móvil está hecha con React Native, Expo SDK 58 y Expo Router. La API REST usa Node.js, Express y Mongoose; la base de datos configurada para la API es MongoDB Atlas.

La app consulta la API para iniciar sesión, listar y crear alertas, cambiar su estado y retirar alertas aún pendientes. La API controla autenticación, permisos por rol y área, y valida los datos antes de guardarlos.

```mermaid
flowchart LR
    A[Pantalla Expo Router] --> B[Hook o apiClient]
    B -->|HTTP JSON + JWT| C[API Express]
    C --> D{Validación y permisos}
    D --> E[Mongoose]
    E --> F[(MongoDB Atlas)]
    F --> E
    E --> C
    C --> B
    B --> A
```

La ruta elegida fue MongoDB con una API propia en Express/Mongoose. La app nunca recibe la cadena de conexión: usa `EXPO_PUBLIC_API_URL`, una variable pública que solo indica la dirección de la API. Las credenciales, el secreto JWT y `MONGODB_URI` viven en el archivo local `backend/.env`, fuera de Git.

## 2. Modelo documental

La base de la aplicación usa tres colecciones:

| Colección | Contenido |
|---|---|
| `users` | Nombre, correo, hash de contraseña, rol y área cuando corresponde; los miembros registran el estado de revisión de su foto de perfil. |
| `alerts` | Reporte, ubicación, urgencia, estado, referencias a usuarios e imágenes e historial de eventos embebido. |
| `uploads` | Metadatos y bytes de fotos de perfil, reportes y evidencias: autor, tipo, nombre, formato y tamaño. |

El historial se guarda dentro de la alerta porque sus eventos se consultan junto con el caso. Las cuentas y las imágenes se relacionan mediante identificadores. El diagrama, ejemplos de documentos, validadores, índices y consultas se encuentran en [bd-nosql.md](./bd-nosql.md).

Ejemplo representativo de una alerta (sin datos personales):

```json
{
  "title": "Enchufe suelto en sala 201",
  "description": "El enchufe de la pared está suelto y se mueve al conectar un equipo.",
  "area": "TI",
  "urgency": "high",
  "status": "new",
  "moderationStatus": "pending",
  "location": "Sala 201",
  "building": "Pabellón de Aulas A",
  "history": [
    {
      "type": "created",
      "actorName": "Miembro reportante"
    }
  ]
}
```

Los esquemas de MongoDB rechazan documentos inválidos. La API también valida entradas y restringe las operaciones por rol. Las contraseñas se almacenan con bcrypt; los tokens de sesión usan JWT. Las variables de configuración se mantienen en archivos locales ignorados por Git; esta bitácora no incluye sus valores.

## 3. Operaciones e integración

- **Listar y consultar:** los miembros ven sus alertas; encargados, los casos de su área; administración, los casos pendientes de moderación o revisión.
- **Crear:** un miembro registra una alerta desde la app.
- **Actualizar:** encargados y administración avanzan el flujo del caso; cada cambio agrega un evento al historial.
- **Eliminar:** el miembro puede retirar su propia alerta solo mientras siga pendiente de revisión.
- **Puntos:** el perfil consulta `GET /api/alerts/points/:userId`. MongoDB calcula 10 puntos por cada alerta cuyo cierre fue aprobado; una cuenta nueva comienza con 0.
- **Función nativa:** el formulario solicita permiso para usar la cámara o la galería del teléfono y permite adjuntar una foto. Las nuevas imágenes se envían a la API y sus bytes y metadatos quedan en MongoDB, por lo que sobreviven los reinicios de un host con disco efímero. Los archivos locales antiguos no se migran automáticamente.
- **Verificación del perfil:** el registro exige una foto clara del rostro y consentimiento para la revisión manual. Administración puede aprobarla o rechazarla desde Usuarios; una foto pendiente o rechazada restringe al miembro al perfil. El rechazo da 7 días para reemplazarla; al vencer, la cuenta y la foto se eliminan y sus alertas quedan anonimizadas. Los roles de gestión creados por terminal están exentos.

## 4. Verificaciones realizadas

El 4 de diciembre de 2026 se comprobaron los siguientes resultados:

- La API respondió `status: ok` y `database: connected` en `/api/health`.
- Las validaciones MongoDB están activas para `users`, `alerts` y `uploads`.
- `npm test`: 11 pruebas aprobadas.
- `npm run test:integration`: 1 prueba de integración aprobada contra una base aislada `fixly_test`; verifica los 0 puntos iniciales y 10 después de aprobar un cierre, y limpia sus propios registros.
- `npm run lint` y `npx tsc --noEmit` en `mobile/`: aprobados.
- `npx expo install --check`: dependencias compatibles con SDK 58; `npx expo-doctor`: 20 de 20 comprobaciones aprobadas.
- `npx expo export --platform android`: bundle Android generado correctamente.
- La API y Metro respondieron por la dirección LAN del computador. Esto no sustituye la apertura y prueba de la app en el teléfono.
- Consulta de solo lectura del 9 de diciembre: en `Fixly` hay 1 admin, 1 encargado y 2 miembros; se encontraron 2 alertas y 3 imágenes. El reporte de TI que describiste tiene evidencia y eventos `created`, `accepted`, `resolved` y `closure_approved`; su `moderationStatus` continúa `pending`, así que no se cuenta como moderado.

Las capturas de la base y las operaciones documentadas están en [docs/img](./img/), incluidas las capturas del seed, los índices y el rechazo de documentos inválidos. Las capturas son evidencia de las ejecuciones de base de datos; **no sustituyen** una captura de la app funcionando en un teléfono.

## 5. Datos y evidencia pendientes

La base `Fixly` tiene 10 alertas: 2 creadas desde la app en el teléfono (con foto) y 8 cargadas con `backend/scripts/seedAlerts.js`, que usa los modelos de Mongoose (pasan por la validación del servidor) y es idempotente. Esas 8 son alertas de muestra con situaciones típicas del campus (aseo, TI, mantenimiento, construcción) en distintos estados; no son incidentes reales confirmados. Existe un seed separado, `fixly_avance`, con 12 usuarios, 27 alertas simuladas y 18 metadatos de imágenes. Cada alerta de prueba está marcada `[SIMULADO]` en el título y aclara en su descripción que es ficticia. Estos registros sirven para probar la app, pero **no cuentan como reportes reales ni como evidencia de incidentes**.

Antes de cerrar la entrega se debe:

- [x] Colección principal con 10 alertas de dominio realista (2 desde la app, 8 de muestra con `seedAlerts.js`), sin datos personales innecesarios.
- [x] Cuentas de miembro, encargado (TI) y administración creadas en `Fixly` para demostrar los tres roles.
- [x] Abrir Fixly en Expo Go desde un iPhone y registrar una cuenta de miembro; la cuenta quedó en MongoDB.
- [x] Recorrido completo de una alerta con los tres roles: la alerta «Computador sin internet» pasó por creación, aceptación, resolución y cierre aprobado (ver su `history` en Atlas).
- [x] Cámara y galería probadas en el teléfono, incluido el rechazo del permiso (captura abajo).
- [x] Documentos reales en Atlas: la alerta del recorrido y sus imágenes en `uploads` (capturas abajo). En la defensa se muestran las tres colecciones en vivo.
- [x] API desplegada en Render Free: https://fixly-api-vj4m.onrender.com (`/api/health` responde `database: connected`). El Blueprint está en `render.yaml`; ingresar `MONGODB_URI` en el panel del host y aplicar el esquema actualizado a `Fixly` antes de subir nuevas imágenes. El plan gratuito puede suspenderse por inactividad; las imágenes nuevas quedan en Atlas, no en el disco efímero del servicio.
- [x] Capturas propias de la app en el teléfono (ver tabla de abajo).

### Capturas tomadas en el teléfono (iPhone, Expo Go, API en Render)

Recorrido real de la alerta «Computador sin internet» con los tres roles. La foto se tomó con `expo-image-picker`, se subió a `POST /api/uploads`, quedó guardada en la colección `uploads` y la alerta la referencia con `photoMediaId` (reporte) y `evidenceMediaId` (cierre).

| Miembro: detalle con foto e historial | Encargado TI: bandeja «En atención» | Encargado: caso resuelto, espera revisión |
|---|---|---|
| <img src="./img/app-01-miembro-detalle-alerta-con-foto.png" width="220"> | <img src="./img/app-02-encargado-bandeja-en-atencion.png" width="220"> | <img src="./img/app-03-encargado-alerta-resuelta.png" width="220"> |

| Admin: moderación | Admin: verificar cierre (foto antes / evidencia después) | Miembro: +10 puntos tras el cierre | Encargado: bitácora |
|---|---|---|---|
| <img src="./img/app-04-admin-moderacion.png" width="170"> | <img src="./img/app-05-admin-verificar-cierre-fotos.png" width="170"> | <img src="./img/app-06-miembro-perfil-puntos.png" width="170"> | <img src="./img/app-07-encargado-bitacora.png" width="170"> |

**Permiso de cámara rechazado:** con el acceso a la cámara desactivado para Expo Go, «Tomar foto» no abre la cámara. `usePhotoPicker.ts` recibe `granted: false` de `requestCameraPermissionsAsync()` y muestra un mensaje bajo los botones. La app sigue funcionando y el miembro puede elegir una foto de la galería o enviar la alerta sin foto.

<img src="./img/app-08-permiso-camara-rechazado.png" width="220">

**El mismo dato en Atlas:** el documento de la alerta con sus referencias y el historial embebido, y la colección `uploads` con la foto de reporte y la de evidencia.

<img src="./img/atlas-01-documento-alerta.png" width="420"> <img src="./img/atlas-02-coleccion-uploads.png" width="420">

## 6. Uso de herramientas de IA

Se usaron asistentes de IA como apoyo de programación, pruebas y documentación.

- **Prompt principal:** revisar la rúbrica, recorrer todas las rutas de Fixly, encontrar errores funcionales y dejar el proyecto preparado para una defensa sin alterar cuentas reales.
- **Correcciones relevantes:** se detectó y corrigió el valor inicial incorrecto de puntos: una cuenta nueva debe comenzar en 0 y sumar 10 por cada cierre aprobado. También se incorporó una prueba unitaria específica para ese cálculo.
- **Validación humana:** los cambios deben revisarse ejecutando la app y la API; la prueba de integración requiere una base MongoDB disponible y no debe usarse para afirmar datos reales que no hayan sido observados.
- El registro disponible está en [Bitacoradeia.md](./evidencia_ia/Bitacoradeia.md). Se debe conservar la revisión humana de los cambios y añadir cualquier interacción relevante para esta entrega, sin inventar prompts ni evidencia.
