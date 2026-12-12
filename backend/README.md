# Fixly API

API REST de Node.js, Express y MongoDB para las cuentas y alertas de Fixly. La app móvil consume esta API y las imágenes se guardan como bytes en MongoDB.

## Requisitos

- Node.js 20 o superior.
- Docker Desktop con el motor en ejecución para MongoDB local, o una URI de MongoDB Atlas.

## Configuración

Desde `backend/`, inicia MongoDB local. Docker guarda los datos en un volumen persistente y publica el puerto solo en `localhost`:

```powershell
docker compose up -d
docker compose ps
```

La instancia local no requiere usuario ni contraseña y no queda expuesta a la red. Usa una base Atlas para desarrollo compartido o despliegue; no publiques la URI ni credenciales.

Luego configura e inicia la API:

```powershell
Copy-Item .env.example .env
```

Para MongoDB local, `MONGODB_URI=mongodb://127.0.0.1:27017/fixly` ya apunta a la base correcta. Edita `.env` y reemplaza `JWT_SECRET` por una clave aleatoria de al menos 32 caracteres. La API no iniciará con el valor de ejemplo. Puedes generar una clave con:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Instala dependencias e inicia la API:

```powershell
npm install
npm run dev
```

La API queda en `http://localhost:3000`. Confirma la conexión de la API y MongoDB con:

```powershell
Invoke-RestMethod http://localhost:3000/api/health
```

Debe responder `status: ok` y `database: connected`. La app móvil detecta la IP del computador desde el servidor de Expo; si no logra conectarse, configura `EXPO_PUBLIC_API_URL` en `mobile/.env.local` con esa IP y el puerto `3000`. En Expo Web, agrega el origen correspondiente a `CLIENT_ORIGINS`. `localhost` en el teléfono apunta al teléfono, no al computador.

### Probar desde un teléfono con Expo Go

1. Deja la API ejecutándose en una terminal desde `backend/`. Si `backend/.env` ya existe, no lo reemplaces con el archivo de ejemplo.
2. Conecta el teléfono y el computador a la misma red Wi-Fi. Comprueba primero `/api/health` desde el computador.
3. En otra terminal, desde `mobile/`, ejecuta:

   ```powershell
   npx expo start --go --host lan
   ```

4. Escanea el QR con Expo Go. Durante el desarrollo, la app detecta la dirección del computador que sirve Expo y usa el puerto `3000` para la API. Si no logra conectarse, revisa que el firewall de Windows permita Node.js y que ambos dispositivos sigan en la misma red.

Esta configuración expone la API solo a la red local para la prueba; MongoDB continúa conectado desde el backend y no se debe abrir el puerto de MongoDB al teléfono ni a Internet. Para la entrega se debe agregar a la bitácora la URL pública de la API desplegada y comprobar que las imágenes subidas se guarden en almacenamiento persistente.

Para detener MongoDB sin borrar los datos:

```powershell
docker compose down
```

Los datos están en un volumen persistente. Para eliminar también la base local y todo su contenido, ejecuta `docker compose down --volumes` desde `backend/`.

## Crear usuarios de gestión

El registro desde la app crea miembros. Para crear un encargado o administrador, abre otra terminal desde `backend/` y ejecuta:

```powershell
npm run create-user
```

Escribe el nombre, el correo y el rol que te pida el programa. Si eliges `manager`, selecciona el área (`Aseo`, `TI`, `Mantenimiento` o `Construcción`) e ingresa una contraseña en la terminal; se muestra enmascarada mientras escribes. Debe tener entre 8 y 72 bytes. Si eliges `admin`, el programa genera una contraseña provisoria aleatoria y la muestra una sola vez: guárdala para iniciar sesión y no la subas a Git. Repite el comando para crear cada cuenta de gestión. El programa usa la conexión configurada en `backend/.env`; no compartas ese archivo.

También se pueden proporcionar las variables `NEW_USER_NAME`, `NEW_USER_EMAIL`, `NEW_USER_PASSWORD` y `NEW_USER_ROLE` en el entorno para automatizar la creación. Para rol `manager`, añade `NEW_USER_AREA`. Las contraseñas se guardan con bcrypt; el registro público nunca permite asignar roles privilegiados.

Esta base guarda solo datos reales. Los datos de prueba del avance de base de datos se cargan en una base separada (`fixly_avance`) con los scripts de [database/](../database/); ver [docs/bd-nosql.md](../docs/bd-nosql.md).

## Rutas

Todas las respuestas de error usan `{ "error": "..." }`. Las rutas protegidas requieren `Authorization: Bearer <token>`.

| Método | Ruta | Acceso |
|---|---|---|
| GET | `/api/health/live` | Público |
| GET | `/api/health` | Público; estado de MongoDB |
| GET | `/api/users` | Admin; lista usuarios, rol, área y estado de revisión de foto |
| GET | `/api/users/managers` | Encargado o admin; lista encargados y áreas |
| POST | `/api/users/me/profile-photo` | Miembro; reemplaza la foto pendiente o rechazada con multipart `file` |
| POST | `/api/users/:id/profile-photo-review` | Admin; `{ "approved": true|false }` |
| POST | `/api/push-tokens/register` | Autenticado; registra el token Expo del dispositivo |
| POST | `/api/push-tokens/unregister` | Autenticado; elimina el token del dispositivo al cerrar sesión |
| POST | `/api/uploads?kind=report\|evidence` | Miembro o encargado; multipart `file` |
| GET | `/api/uploads/:id` | Propietario, encargado autorizado o admin; foto de perfil solo para su dueño o admin |
| POST | `/api/auth/register` | Público; crea miembro y requiere foto de perfil multipart `file` |
| POST | `/api/auth/login` | Público |
| GET | `/api/auth/me` | Autenticado |
| GET | `/api/alerts` | Autenticado; filtra por rol |
| POST | `/api/alerts` | Miembro; `photoId` es opcional |
| DELETE | `/api/alerts/:id` | Miembro dueño; solo mientras está pendiente de moderación |
| GET | `/api/alerts/stats/manager` | Encargado; estadísticas de su bitácora (agregación) |
| GET | `/api/alerts/:id` | Dueño, encargado del área o admin |
| POST | `/api/alerts/:id/accept` | Encargado |
| POST | `/api/alerts/:id/reassign` | Encargado; `{ "area": "TI" }`; deriva una alerta nueva a otra área |
| POST | `/api/alerts/:id/release` | Encargado asignado |
| POST | `/api/alerts/:id/resolve` | Encargado asignado; requiere `evidenceId` |
| GET | `/api/alerts/moderation/pending` | Admin |
| POST | `/api/alerts/:id/moderation` | Admin; `{ "valid": true|false }` |
| GET | `/api/alerts/closures/pending` | Admin |
| POST | `/api/alerts/:id/review` | Admin; `{ "approved": true|false }` |
| GET | `/api/alerts/points/:userId` | Dueño o admin |

Las imágenes JPG, PNG y WebP se suben como multipart con el campo `file`, con un máximo de 5 MB. El servidor valida tipo MIME y firma del archivo y almacena los bytes en MongoDB. El registro requiere una foto clara de rostro; administración la aprueba o rechaza desde la app. Mientras esté pendiente o rechazada, el miembro solo puede acceder a su perfil y reemplazar la foto. Un rechazo concede 7 días para corregirla. Al vencer el plazo, la API elimina la cuenta y la foto de perfil, anonimiza el autor e historial de sus alertas y conserva los reportes y sus imágenes asociadas. Los puntos se calculan a partir de alertas aprobadas: una cuenta nueva comienza con 0 y gana 10 por cada cierre aprobado.

La app registra los tokens Expo en la cuenta autenticada y los elimina al cerrar sesión. La API envía avisos mediante Expo Push Service y descarta tokens que Expo reporta como no registrados. Los errores de entrega quedan en el log de la API; no interrumpen la creación o actualización de una alerta.

## Pruebas

```powershell
npm test
npm run test:integration
```

La prueba de integración usa `fixly_test` en MongoDB local (o `MONGODB_TEST_URI` si se define), crea cuentas de prueba únicas, verifica el flujo completo y elimina sus propios registros. No apunta a la base de desarrollo `fixly`.
