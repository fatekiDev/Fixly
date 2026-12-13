# Guion del pitch Fixly (máximo 3:00)

## 1. Portada [0:00 - 0:15]

Hola, soy Benjamín Concha y les presento Fixly: una app móvil para reportar, asignar y resolver averías en instituciones con mucha gente.

## 2. Problema [0:15 - 0:40]

Piensen en la última vez que vieron algo roto en la universidad: un computador sin internet, una luz quemada, un baño con una fuga. Hoy, que se arregle depende de que alguien avise a la persona correcta o de que el encargado lo vea por casualidad. Y quien avisó nunca sabe qué pasó.

## 3. Solución [0:40 - 1:00]

Fixly conecta a quien detecta el problema con quien lo resuelve. Hay tres roles: el miembro reporta con foto, el encargado del área atiende y sube evidencia, y el administrador verifica el cierre. Si se aprueba, el miembro gana puntos.

## 4. Tecnologías [1:00 - 1:25]

Por detrás: la app está hecha con React Native y Expo. Se comunica con una API REST en Node y Express desplegada en Render, y los datos y las fotos se guardan en MongoDB Atlas. Cada usuario entra con un token JWT, las contraseñas van cifradas con bcrypt y la API controla qué puede hacer cada rol.

## 5. Demostración (video) [1:25 - 2:30]  Deja correr el video sin sonido y narra encima.

Veamos una alerta en la app. Como miembro reporto un problema con foto, urgencia y área responsable. El encargado de esa área la recibe en su bandeja y la acepta. La soluciona, sube una foto de evidencia y la marca como resuelta. Después el administrador verifica el cierre y quien reportó gana 10 puntos.

## 6. Próximos pasos [2:30 - 2:55]

Lo que viene: validar las notificaciones push en un Android con la app instalada, publicar la app para dejar de depender de Expo Go, y hacer un piloto en la Universidad de Los Lagos con encargados reales. Fixly: reporta, asigna y resuelve. ¡Gracias!

## 7. Anexo: pantallas

RESPALDO: úsala solo si el video falla o si el jurado pregunta por el flujo.

## 8. Anexo: verificación

RESPALDO: verificación del cierre y puntos.

## Antes de presentar

- [ ] Abrir https://fixly-api-vj4m.onrender.com/api/health unos minutos antes (Render gratis se duerme).
- [ ] Si vas a mostrar la app en vivo: levantar Expo en el PC y probar la conexión con el hotspot del teléfono. Expo Go depende de tu computador.
- [ ] Grabar la pantalla del iPhone con el recorrido (máximo 60 s), ponerlo en la diapositiva 5 y probarlo en el equipo del auditorio.
- [ ] Dejar las sesiones de los tres roles listas y el brillo alto.

## Preguntas probables

- **¿Qué pasa con los reportes falsos?** El administrador los declina y cada miembro pasa por una revisión manual de su foto de perfil.
- **¿Por qué MongoDB?** El historial de cada alerta va embebido en el mismo documento, así el detalle se lee de una vez.
- **¿Dónde se guardan las fotos?** En MongoDB, porque el disco de Render gratis se borra. Para crecer conviene un almacenamiento de objetos.
- **¿Cómo protegen los datos?** Contraseñas con bcrypt, sesiones con JWT y permisos por rol en la API.
- **¿Funcionan las notificaciones?** Están integradas con Expo Push; falta verificar la entrega en un Android con la app instalada.
- **¿Cómo se calculan los puntos?** 10 por cada alerta con cierre aprobado.
