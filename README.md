# Fixly 🔧

> Reporta, asigna y resuelve. App móvil para detectar y gestionar averías en instituciones con mucha gente.

![React Native](https://img.shields.io/badge/React_Native-20232A?logo=react&logoColor=61DAFB)
![Expo](https://img.shields.io/badge/Expo-000020?logo=expo&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)
![Estado](https://img.shields.io/badge/estado-MVP%20completado-success)

> **Estado: MVP completado.** Fixly cuenta con una app Android instalable para
> distribución interna y una API conectada a MongoDB Atlas. Aún no está publicada
> en Google Play ni en App Store.

![Fixly - Reporta, asigna y resuelve](./docs/img/banner.svg)

## ¿Qué es Fixly?

En instituciones con alta densidad de personas (universidades, colegios, empresas), detectar a tiempo una avería depende de que alguien avise al encargado o de que este la vea por casualidad. **Fixly** conecta a quienes detectan un problema con quienes tienen que resolverlo, de forma directa, trazable y verificable.

El proyecto parte desde el caso de la Universidad de Los Lagos, con la idea de escalar a otras instituciones.

## ¿Cómo funciona?

1. Un **miembro** (alumno, trabajador) envía una alerta con foto, título, descripción, urgencia y área responsable.
2. El **administrador** revisa la publicación: puede aprobarla, declinarla si es falsa o duplicada, o corregir su área antes de aprobarla.
3. Solo después de aprobarse, el **encargado** del área recibe el aviso, acepta el caso, lo resuelve y sube evidencia.
4. El **administrador** revisa el cierre y puede aprobarlo o solicitar que el encargado continúe trabajando.
5. El miembro que reportó **gana puntos** y el caso queda en la **bitácora** del encargado.
6. Al registrarse, cada miembro adjunta una foto clara de su rostro. Administración la revisa manualmente; hasta aprobarla, la cuenta solo permite corregir la foto. Si se rechaza, hay 7 días para reemplazarla; vencido el plazo, se elimina la cuenta y sus alertas quedan anonimizadas.

## Roles

| Rol | Qué hace |
|---|---|
| Miembro | Publica alertas, sigue su estado y acumula puntos |
| Encargado | Recibe alertas de su área, acepta y resuelve casos, y mantiene su bitácora |
| Administrador | Revisa fotos de perfil, declina publicaciones falsas, verifica cierres y aprueba la entrega de puntos |

Las áreas se distinguen así: **Aseo** atiende limpieza e higiene; **Mantenimiento**, reparaciones de espacios e instalaciones; **TI**, equipos y servicios tecnológicos; y **Construcción**, daños estructurales u obras. La app muestra ejemplos en la ayuda contextual del selector.

## Apariencia

Fixly ofrece temas azul/cian claro y oscuro, además de una opción para seguir la apariencia del dispositivo. La selección se guarda en el dispositivo y se puede cambiar desde Perfil (o Bitácora para encargados). El tema oscuro conserva los azules de marca sobre fondos azul marino.

| Token | Claro | Oscuro |
|---|---|---|
| Primario | `#2F6BFF` | `#5B8CFF` |
| Primario oscuro / texto de acción | `#1B3FD6` | `#9BB9FF` |
| Acento cian | `#22D3EE` | `#22D3EE` |
| Texto cian accesible | `#006A82` | `#22D3EE` |
| Fondo | `#F5F7FB` | `#071426` |
| Superficie | `#FFFFFF` | `#102039` |
| Texto | `#0B1220` | `#F3F7FF` |
| Texto secundario | `#64748B` | `#A7B7CC` |
| Texto sobre primario | `#FFFFFF` | `#071426` |
| Borde | `#E2E8F0` | `#263B57` |
| Información | `#EAF1FF` | `#142D4A` |
| Éxito | `#22C55E` | `#4ADE80` |
| Texto de éxito | `#166534` | `#4ADE80` |
| Advertencia | `#F59E0B` | `#FBBF24` |
| Texto de advertencia | `#854D0E` | `#FBBF24` |
| Peligro | `#EF4444` | `#FB7185` |
| Texto de peligro | `#B42318` | `#FB7185` |
| Fondo de éxito | `#DCFCE7` | `#123A2A` |
| Fondo de advertencia | `#FEF3C7` | `#3D3013` |
| Fondo de peligro | `#FEE2E2` | `#431C2A` |
| Fondo neutro | `#F1F5F9` | `#192B43` |

## Diseño

Wireframes y guía de estilo en [Figma](https://www.figma.com/design/MMwruC6KJkDcTfi41Zc6zV).
Estilo: minimalista tipo iOS, con acentos futuristas en azul y cian.

<p align="center">
  <img src="docs/wireframes/Gu%C3%ADa-de-estilo.png" width="280" alt="Guía de estilo" />
  <img src="docs/wireframes/L1-Iniciar-sesion.png" width="150" alt="Iniciar sesión" />
  <img src="docs/wireframes/R1-Crear-cuenta.png" width="150" alt="Crear cuenta" />
</p>
<p align="center">
  <img src="docs/wireframes/M1-Mis-alertas.png" width="150" alt="Mis alertas" />
  <img src="docs/wireframes/M2-Nueva-alerta.png" width="150" alt="Nueva alerta" />
  <img src="docs/wireframes/M3-Detalle-de-alerta.png" width="150" alt="Detalle de alerta para miembro" />
  <img src="docs/wireframes/M4-Perfil-y-puntos.png" width="150" alt="Perfil y puntos" />
</p>
<p align="center">
  <img src="docs/wireframes/E1-Bandeja-de-alertas.png" width="150" alt="Bandeja de alertas para encargado" />
  <img src="docs/wireframes/E2-Detalle-y-gesti%C3%B3n.png" width="150" alt="Detalle y gestión para encargado" />
  <img src="docs/wireframes/E3-Bitacora.png" width="150" alt="Bitácora del encargado" />
  <img src="docs/wireframes/A1-Moderacion.png" width="150" alt="Moderación para administrador" />
  <img src="docs/wireframes/A2-Verificar-cierre.png" width="150" alt="Verificar cierre" />
</p>

## Capturas actuales de la aplicación

Capturas reales de la versión actual, separadas de los wireframes de diseño. Se tomaron
en la vista web local usando cuentas y casos ficticios del entorno de pruebas; los casos
marcados `[SIMULADO]` no son incidentes reales ni datos de producción.

<p align="center">
  <img src="docs/img/app-08-miembros-destacados-desktop.png" width="260" alt="Ranking institucional de miembros destacados" />
  <img src="docs/img/app-09-admin-moderacion.png" width="260" alt="Moderación de publicaciones y corrección de área" />
  <img src="docs/img/app-14-ayuda-area.png" width="260" alt="Ayuda para distinguir las áreas responsables" />
</p>
<p align="center">
  <img src="docs/img/app-12-encargado-bandeja.png" width="260" alt="Bandeja de alertas del encargado de TI" />
  <img src="docs/img/app-13-encargado-bitacora.png" width="260" alt="Bitácora de trabajo del encargado" />
  <img src="docs/img/app-10-admin-usuarios.png" width="260" alt="Administración de cuentas y roles" />
</p>

## Stack tecnológico

| Capa | Tecnología |
|---|---|
| App móvil | React Native + Expo |
| Backend (API REST) | Node.js + Express + Mongoose |
| Base de datos | MongoDB local (Docker) / MongoDB Atlas |
| Visualización durante el desarrollo | Expo Go |
| Fotos de perfil, alertas y evidencias | Subida multipart autenticada (JPG, PNG, WebP), bytes guardados en MongoDB |
| Notificaciones | Expo Push Service |

## Estado del proyecto

El MVP incluye:

- Registro de miembros con revisión de foto de perfil, autenticación y permisos por rol.
- Creación y seguimiento de alertas con fotos, urgencia y área responsable.
- Gestión de casos por encargados, reasignación, evidencia y bitácora.
- Moderación administrativa de publicaciones, corrección de área y revisión de cierres.
- Ranking institucional, puntos y dashboard personal de progreso.
- Temas claro/oscuro, navegación móvil y notificaciones push para Android.
- API REST en Render y base MongoDB Atlas; las imágenes se almacenan en MongoDB.

La suite unitaria del backend se ejecuta con `npm test` desde `backend/`. Las pruebas de
integración requieren una base MongoDB de prueba configurada mediante
`MONGODB_TEST_URI`.

### Descargar la demo Android

El APK más reciente es una compilación interna de Android, no una publicación de tienda:

- [Descargar Fixly para Android](https://expo.dev/artifacts/eas/oZTgqfRTab79n9hGvnqSv6OZ0u8UAonbGTrAyDE5ZHI.apk)
- [Ver detalles del build en Expo](https://expo.dev/accounts/fatekidev/projects/mobile/builds/93bdb19b-a6c7-47ad-a206-55ea78b3f274)

El enlace directo del APK es temporal. Para generar otro desde `mobile/`, ejecuta
`npx eas-cli@latest build --profile preview --platform android`; el perfil `preview`
genera un APK conectado a la API de producción. Una vez instalado, funciona sin Expo Go
ni Metro, con conexión a Internet. Android puede solicitar permiso para instalar
aplicaciones descargadas fuera de Play Store.

### Antes de publicar en tiendas

- Preparar y enlazar una política de privacidad que explique el uso de fotos, datos de
  cuenta, alertas y el proceso de eliminación.
- Probar en dispositivos Android reales el registro, la moderación, la gestión de casos,
  los cierres, la carga de imágenes y las notificaciones push.
- Considerar un plan de hosting sin suspensión por inactividad antes de una difusión
  amplia; el servicio gratuito de Render puede tardar en responder al primer acceso.
- Para Google Play, crear y revisar un build de producción y completar la ficha y los
  requisitos de publicación. Para iOS faltan configurar APNs y contar con una membresía
  Apple Developer.

## Estructura del repositorio

```
Fixly/
├── mobile/     # App móvil React Native + Expo
├── backend/    # API REST con Node.js, Express y MongoDB
├── database/   # Base NoSQL: validaciones $jsonSchema, datos de prueba, consultas e índices
├── docs/       # Wireframes, guía de diseño, bitácora e informe bd-nosql.md
└── README.md
```

## Base de datos NoSQL

El modelo documental de MongoDB (colecciones, validación, datos de prueba, consultas por pantalla e índices) está documentado en [docs/bd-nosql.md](docs/bd-nosql.md) y los scripts en [database/](database/).

## Cómo correr la app

La app móvil usa React Native, Expo y Expo Router. Para abrirla con Expo Go:

```powershell
git clone https://github.com/fatekiDev/Fixly.git
cd Fixly/mobile
npm install
Copy-Item .env.example .env.local
```

Para que Expo Go use el backend desplegado, deja esta URL en `mobile/.env.local`:

```env
EXPO_PUBLIC_API_URL=https://fixly-api-vj4m.onrender.com
```

Después inicia Expo:

```powershell
npx expo start --go --host lan
```

Escanea el código QR con Expo Go. Con `--host lan`, el teléfono y el computador deben
estar en la misma red Wi-Fi para cargar el bundle; si no es posible, prueba
`npx expo start --go --tunnel`. La app se conecta a la API de producción por Internet.
Para trabajar con una API local, sigue las instrucciones de [backend/README.md](backend/README.md)
y configura la IP local del computador en `EXPO_PUBLIC_API_URL`. No subas archivos
`.env.local` ni credenciales al repositorio.

### Notificaciones push

Fixly envía avisos a encargados cuando llega una alerta de su área, al miembro cuando
cambia el estado de un reporte y a administración cuando hay un cierre pendiente. Android
usa FCM; `google-services.json` y las credenciales de envío no deben reemplazarse ni
compartirse al usar el proyecto original. Expo Go no permite probar notificaciones
remotas en Android: instala el APK de arriba o genera un development build. Para este
último, desde `mobile/` ejecuta:

```powershell
npx eas-cli@latest build --profile development --platform android
npx expo start --dev-client
```

La configuración de notificaciones para iOS/APNs todavía está pendiente.

La base de la app (`Fixly`) no trae datos de prueba: los miembros se registran desde la app y las cuentas de encargado o administrador se crean con `npm run create-user` (ver [backend/README.md](backend/README.md)). Cada cuenta de encargado solo recibe alertas de su área.

### Backend API y base de datos

- API de producción: https://fixly-api-vj4m.onrender.com
- Estado de API y conexión MongoDB: https://fixly-api-vj4m.onrender.com/api/health
- La API está alojada en Render y la base de producción en MongoDB Atlas. La URI y los
  secretos se configuran solo en el backend; no se incluyen en la app móvil.
- El plan gratuito de Render puede suspenderse por inactividad, por lo que la primera
  solicitud después de una pausa puede tardar.


Consulta la [guía del backend](backend/README.md) para configurar MongoDB, iniciar la API y crear cuentas de encargado o administrador.

## Contexto

Proyecto desarrollado para el ramo Tecnologías Web y Móviles, Ingeniería Civil en Informática, Universidad de Los Lagos.

## Autor

**Benjamin Concha**
