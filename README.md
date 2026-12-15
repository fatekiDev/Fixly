# Fixly 🔧

> Reporta, asigna y resuelve. App móvil para detectar y gestionar averías en instituciones con mucha gente.

![React Native](https://img.shields.io/badge/React_Native-20232A?logo=react&logoColor=61DAFB)
![Expo](https://img.shields.io/badge/Expo-000020?logo=expo&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?logo=mongodb&logoColor=white)
![Estado](https://img.shields.io/badge/estado-en%20desarrollo-orange)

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

- [x] Migrar la base móvil de Flutter a React Native + Expo
- [x] Configurar Expo Go para visualizar la app durante el desarrollo
- [x] Implementar navegación, registro y login con roles (datos de prueba)
- [x] Wireframes y guía de estilo en Figma
- [x] Aplicar la paleta visual en React Native
- [x] Pantallas del miembro (lista, crear alerta con cámara, detalle, perfil)
- [x] Flujos del encargado (bandeja, atención y bitácora)
- [x] Moderación de publicaciones y revisión de cierres por administrador
- [x] Sistema de puntos
- [x] API backend con Node + Express + MongoDB
- [x] Autenticación JWT y permisos por rol en la API
- [x] Conectar la autenticación y las alertas móviles a la API
- [x] Subir y mostrar fotos con permisos autenticados
- [x] Implementar registro de dispositivos y avisos push para los flujos principales
- [x] Configurar FCM para Android y generar un development build
- [x] Instalar el build y verificar la recepción de una notificación en Android

La API implementa cuentas, alertas, moderación, revisión de cierres, puntos, imágenes y envío de notificaciones. La app móvil guarda el JWT de forma segura, registra el token push con la cuenta y abre la alerta correspondiente al tocar una notificación. Android ya tiene FCM configurado y un development build generado; falta instalarlo en un teléfono y confirmar la entrega real. iOS queda pendiente de credenciales APNs y una membresía Apple Developer. Las imágenes se guardan localmente en desarrollo; para desplegar se debe configurar almacenamiento persistente/objetos.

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

La app móvil usa React Native, Expo y Expo Router. Para iniciar el servidor de desarrollo:

```bash
git clone <url-del-repositorio>
cd Fixly/mobile
npm install
npx expo start --go --host lan
```

Antes de iniciar la app, levanta MongoDB y la API siguiendo [backend/README.md](backend/README.md). Copia `mobile/.env.example` a `mobile/.env.local` y reemplaza la IP por la dirección local de tu computador; el `.env.local` no se sube a Git. Luego inicia Expo:

```powershell
Copy-Item .env.example .env.local
npx expo start --go --host lan
```

Escanea el código QR con Expo Go para visualizar la app en un dispositivo. La API y el teléfono deben estar en la misma red Wi-Fi.

### Notificaciones push

Las notificaciones se envían a encargados cuando llega una alerta de su área, al miembro cuando cambia el estado de su alerta y a administración cuando un cierre queda pendiente de revisión. Para habilitar la recepción en un teléfono:

1. Desde `mobile/`, inicia sesión con `npx eas-cli@latest login` y configura el proyecto con `npx eas-cli@latest build:configure --platform android` (o `ios`). EAS vincula el proyecto y genera `eas.json`.
2. Para Android, crea un proyecto Firebase para `com.fixly.mobile`, descarga `google-services.json` en `mobile/` y configura `android.googleServicesFile` con esa ruta en `app.json`. Sube la clave de cuenta de servicio FCM v1 a las credenciales del proyecto Expo; esa clave privada no debe compartirse ni subirse al repositorio. Para iOS, configura las credenciales de APNs desde el flujo de Expo.
3. Genera un development build con `npx eas-cli@latest build --profile development --platform android` (o `ios`). EAS entrega un enlace para instalarlo; no se necesita conectar el teléfono por cable.
4. Instala el build, inicia el servidor con `npx expo start --dev-client`, abre Fixly, inicia sesión y permite notificaciones.

Las notificaciones remotas requieren un development build; Expo Go no las admite en Android. Para iOS se necesita una cuenta Apple Developer para crear las credenciales APNs.

La base de la app (`Fixly`) no trae datos de prueba: los miembros se registran desde la app y las cuentas de encargado o administrador se crean con `npm run create-user` (ver [backend/README.md](backend/README.md)). Cada cuenta de encargado solo recibe alertas de su área.

### Backend API

API desplegada en Render (plan gratis, se suspende por inactividad; abre la URL antes de usar la app): https://fixly-api-vj4m.onrender.com. La app la usa con `EXPO_PUBLIC_API_URL` en `mobile/.env.local`; la cadena de MongoDB vive solo en el backend (`MONGODB_URI` en Render).


Consulta la [guía del backend](backend/README.md) para configurar MongoDB, iniciar la API y crear cuentas de encargado o administrador.

## Contexto

Proyecto desarrollado para el ramo Tecnologías Web y Móviles, Ingeniería Civil en Informática, Universidad de Los Lagos.

## Autor

**Benjamin Concha**
