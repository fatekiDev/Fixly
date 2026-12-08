# Bitácora autónoma — Avance N°2

**Proyecto:** Fixly  
**Autor:** Benjamin Concha  
**Fecha de revisión:** 4 de diciembre de 2026  
**Estado:** avance verificable; la API y Expo responden en la red local. Faltan la prueba presencial en teléfono, los datos reales de demostración y el enlace de despliegue de la API.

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
| `users` | Nombre, correo, hash de contraseña, rol y área cuando corresponde. |
| `alerts` | Reporte, ubicación, urgencia, estado, referencias a usuarios e imágenes e historial de eventos embebido. |
| `uploads` | Metadatos de fotos y evidencias: autor, tipo, nombre, formato y tamaño. |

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
- **Función nativa:** el formulario solicita permiso para usar la cámara o la galería del teléfono y permite adjuntar una foto. La imagen se envía a la API, se asocia a la alerta y sus metadatos quedan en MongoDB. Durante el desarrollo, los archivos de imagen se guardan en el disco del servidor API; un despliegue requiere almacenamiento persistente para esos archivos.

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

Las capturas de la base y las operaciones documentadas están en [docs/img](./img/), incluidas las capturas del seed, los índices y el rechazo de documentos inválidos. Las capturas son evidencia de las ejecuciones de base de datos; **no sustituyen** una captura de la app funcionando en un teléfono.

## 5. Datos y evidencia pendientes

La base `Fixly` a la que apunta la API tiene actualmente **1 miembro (registrado desde el teléfono), 0 encargados, 0 administradores, 0 alertas y 0 imágenes**. Existe un seed separado, `fixly_avance`, con 12 usuarios, 18 alertas y 18 registros de imágenes. Ese conjunto es de prueba: no se presentará como si fueran reportes reales ni se copiará a la base de la app para aparentar uso real.

Antes de cerrar la entrega se debe:

- [ ] Cargar al menos 10 reportes basados en incidentes reales y anonimizados del contexto de uso. No añadir nombres, correos, teléfonos ni otros datos personales innecesarios.
- [ ] Crear cuentas de encargado y administración para la defensa y demostrar los tres roles.
- [x] Abrir Fixly en Expo Go desde un iPhone y registrar una cuenta de miembro; la cuenta quedó en MongoDB.
- [ ] Recorrer creación, atención y revisión de una alerta con los tres roles.
- [ ] Probar cámara y galería, incluida la denegación del permiso, y guardar capturas de los resultados.
- [ ] Mostrar en Atlas las tres colecciones y los documentos reales que se usaron en la prueba.
- [ ] Desplegar la API y registrar aquí su URL. Confirmar que el servicio desplegado puede conectarse a Atlas y conservar las imágenes subidas.
- [ ] Añadir capturas propias de la app y completar los resultados observados durante la defensa.

## 6. Uso de herramientas de IA

Se usaron asistentes de IA como apoyo de programación, pruebas y documentación.

- **Prompt principal:** revisar la rúbrica, recorrer todas las rutas de Fixly, encontrar errores funcionales y dejar el proyecto preparado para una defensa sin alterar cuentas reales.
- **Correcciones relevantes:** se detectó y corrigió el valor inicial incorrecto de puntos: una cuenta nueva debe comenzar en 0 y sumar 10 por cada cierre aprobado. También se incorporó una prueba unitaria específica para ese cálculo.
- **Validación humana:** los cambios deben revisarse ejecutando la app y la API; la prueba de integración requiere una base MongoDB disponible y no debe usarse para afirmar datos reales que no hayan sido observados.
- El registro disponible está en [Bitacoradeia.md](./evidencia_ia/Bitacoradeia.md). Se debe conservar la revisión humana de los cambios y añadir cualquier interacción relevante para esta entrega, sin inventar prompts ni evidencia.
