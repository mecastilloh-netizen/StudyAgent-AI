# Guion de exposición de StudyAgent AI

Duración orientativa de 12 a 15 minutos, con margen adicional para preguntas. Los tiempos son pautas de exposición. La carpeta de evidencias contiene las capturas reales para usar si el aula no dispone del modelo.

| Bloque | Diapositivas | Responsable editable | Acción ante el grupo |
|---|---|---|---|
| Problema y flujo actual | 1–4 | [Integrante] | Explicar cómo se pierde una fecha al copiar mensajes de varias fuentes y qué debe decidir el estudiante. |
| Propuesta y componentes | 5–8 | [Integrante] | Seguir una entrega desde el mensaje hasta la propuesta y señalar dónde se conserva el dato faltante. |
| Arquitectura y supervisión | 9–11 | [Integrante] | Distinguir el modelo, la herramienta y la transacción humana. Mostrar qué ocurre si el horario cambia antes de aprobar. |
| Demostración y resultados | 12–14 | [Integrante] | Ejecutar el caso normal y una excepción. Comparar el registro con la captura inicial y explicar el alcance de las pruebas. |

Con dos integrantes, asigne dos bloques a cada persona. Con tres, combine los dos primeros o divida la demostración entre las últimas dos personas. Con cinco o más, reparta los componentes y los escenarios. Anote los nombres y asigne a cada participante una pregunta técnica; todos deben intervenir.

## Antes de presentar

1. Ejecutar `iniciar.bat`, abrir http://127.0.0.1:4317 y elegir el perfil de demostración.
2. Abrir **Demostración académica**, pulsar **Reiniciar demo** y confirmar la restauración del perfil ficticio. Mostrar el indicador de datos ficticios.
3. Abrir el PowerPoint en modo presentación y dejar el navegador en otra ventana. Para la prueba real, comprobar previamente que `ollama list` incluye `qwen3.5:4b`.

## Recorrido en vivo

**1. Alta con supervisión.** En Demostración académica elegir «Registrar un proyecto» y pulsar Ejecutar escenario. Leer la fecha dinámica y la duración del mensaje. Abrir la consulta de materias y la prioridad. Antes de aprobar, ir a Actividades y buscar «Motor de búsqueda». Regresar a Aprobaciones, modificar los minutos si conviene y aprobar. Buscar de nuevo la actividad y enseñar la entrada de Historial. Indicar que la interpretación de este botón usa reglas y que el cambio en SQLite es real.

**2. Información incompleta.** Reiniciar la demo. Elegir «Completar información». Leer «Tengo que entregar un proyecto de programación» y ejecutar. Mostrar el estado Esperando información. Responder en el cuadro Mensaje con la fecha ISO que aparecía en el caso normal. La propuesta conserva el proyecto y la materia. Rechazar si el equipo desea mantener la agenda inicial.

**3. Conflicto o rechazo.** Reiniciar la demo. Abrir Calendario, vista Día, avanzar a mañana y localizar el taller de las 15:00. En Demostración académica ejecutar «Resolver un conflicto» y abrir detectar_conflictos. Leer el intervalo alternativo. Para mostrar el rechazo de un plan, ejecutar el escenario 5, pulsar Rechazar y volver al día original. El bloque previo permanece.

**4. Modelo real.** En Configuración escoger Ollama local, verificar el nombre del modelo y guardar. Abrir Agente e introducir «Consulta mis actividades pendientes y dime cuál tiene mayor prioridad». Expandir listar_actividades y contrastar el título con Actividades. Describir la variabilidad de la latencia y de la selección del modelo. Si el servicio falla, mostrar el estado de error y abrir `docs/resultados/ollama.json` para comentar la ejecución previamente registrada.

**5. Cierre.** Contrastar los resultados observados con los beneficios esperados. No se midió ahorro de tiempo humano. Mencionar la integración OAuth estudiada y la revisión del flujo que debe firmar el equipo.

## Preguntas para la defensa

* ¿Qué impide una doble escritura? La solicitud pasa de pendiente a resuelta dentro de la misma transacción. Una segunda decisión se rechaza.
* ¿Qué ocurre si el usuario ocupa el intervalo antes de aprobar? El servidor vuelve a comprobar el horario, revierte la operación ante un conflicto y conserva el borrador.
* ¿Cómo continúa una petición incompleta? Se guardan los mensajes y el estado de espera. La siguiente entrada aporta información al encargo anterior.
* ¿Qué parte requiere al modelo? En modo Ollama, la interpretación y la selección de herramienta dependen de una llamada real al modelo. El algoritmo de agenda, los permisos y SQLite son deterministas.
