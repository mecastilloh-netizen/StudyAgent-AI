# Matriz de cumplimiento

Fuente docente: `docs/fuentes/actividad-original.html`. Especificación ampliada: `docs/prompts/encargo-original.txt`. Las rutas de las tablas parten de la raíz del proyecto. **Verificado** indica una comprobación sobre el artefacto o la ejecución citada. **Parcial** indica una limitación de cobertura. **Pendiente del equipo** requiere intervención universitaria.

## Actividad original y criterios docentes

| Requisito de la actividad | Aplicación al caso | Archivo y evidencia | Estado |
|---|---|---|---|
| Resultado 1. Distinguir un agente de un chatbot | Tres enfoques aplicados al mismo conflicto | Informe, p. 3; presentación, diap. 3 | Desarrollado |
| Resultado 2. Identificar un proceso susceptible de automatización | Seguimiento de entregas entre materias y plataformas | Informe, pp. 4–5; diagrama 01 | Desarrollado como caso verosímil |
| Resultado 3. Representar el flujo actual y su rediseño | Flujo manual y flujo con modelo, calendario y validación humana | `docs/diagramas/01-proceso-actual.svg` y `02-proceso-automatizado.svg` | Generados y revisados técnicamente |
| Resultado 4. Explicar los componentes e interacción | Nueve componentes vinculados al ejemplo de fecha faltante | Informe, p. 9; diap. 7–8 | Desarrollado |
| Resultado 5. Seleccionar y justificar modelos | Qwen3.5-4B y adaptadores, con fabricantes, recursos y alcance | Informe, pp. 11, 16 y 18; `docs/resultados/ollama.json` | Modelo local verificado |
| Resultado 6. Demostrar funcionamiento y analizar controles | Seis casos, dos solicitudes reales y pruebas de contrato | `docs/resultados/{escenarios,ollama,controles}.json` | Verificado en el alcance indicado |
| Reto A. Proceso, necesidad, participantes, inicio, entradas, actividades, decisiones, resultados y dificultades | Docente anuncia; estudiante interpreta y reserva. Se explican los puntos de aclaración y replanificación | Informe, pp. 4–6 | Desarrollado |
| Reto B. Diagrama con inicio, entradas, responsables, acciones, decisiones, herramientas, externos, resultados, notificación, cierre y validación | Bifurcaciones por falta de dato, colisión, rechazo y error | Figuras 1–3 y `docs/diagramas/*.mmd` | Verificado por inspección |
| Reto B. Evidencia de generación con IA, corrección y revisión por el equipo | Prompt literal, fuentes y tres correcciones técnicas documentadas | `docs/prompts/diagramas.txt`, `docs/diagramas/revision.md` | Revisión técnica realizada; revisión del equipo pendiente |
| Reto C. Objetivo, modelo, rol, herramientas, memoria, planificación, orquestación, evaluación y supervisión | Las nueve funciones se articulan alrededor de una propuesta con estado | `agent/{system.txt,providers.js,engine.js,planner.js}`, informe p. 9 | Implementado; pruebas de integración |
| Reto D. Selección por tarea, nombre, fabricante, enlace, integración, capacidad, limitaciones, disponibilidad y costo | Modelo local para interpretación y llamadas; servidor y base para autorización y persistencia | Informe, pp. 10–11 y 18; `docs/tecnica.md` | Documentado; inferencia local verificada |
| Reto E. Datos ficticios, entrada, objetivo, pasos, decisiones, acciones, resultado, excepción y valoración | Casos interactivos en página Demostración académica | `frontend/src/agent.tsx`, `tests/scenarios.js`, capturas 03–05 | Verificado |
| Reto E. Diferenciar propuesta, implementación y simulación | Identificación del proveedor, escrituras reales en SQLite ficticia, OAuth estudiado | Informe, pp. 12–17; pantalla Configuración | Verificado |
| Diseño responsable. Permisos mínimos y protección de datos | Catálogo permitido, token local, perfiles aislados, credenciales en entorno | `backend/server.js`, `.env.example`, `docs/resultados/controles.json` | Verificado para una instancia local |
| Diseño responsable. Validación y aprobación humana | Control de fecha, intervalo, duplicado y estado al resolver | `agent/engine.js`, `tests/{domain.test.js,controles.js}` | Verificado |
| Diseño responsable. Trazabilidad y errores | Ejecuciones y resultados de llamadas enlazados a aprobaciones y auditoría | Captura 05; escenario 6; `docs/resultados/controles.json` | Verificado |
| Producto 1. Descripción del proceso | Contexto académico y decisiones del estudiante | Informe, pp. 3–5 | Entregado |
| Producto 2. Flujo elaborado con IA, prompt y revisión grupal | Fuentes, exportaciones y formulario de revisión | `docs/diagramas/`, `docs/prompts/` | Entregado; firma grupal pendiente |
| Producto 3. Diseño del agente | Alcance e interacción de componentes | Informe, pp. 9–10 | Entregado |
| Producto 4. Selección de modelos y herramientas | Justificación y referencias oficiales | Informe, pp. 11 y 18 | Entregado |
| Producto 5. Demostración normal y alternativa | Entrada dinámica, resultados y persistencia comprobada | `tests/scenarios.js`, `docs/evidencias/` | Verificado |
| Producto 6. Análisis de resultados y mejoras | Mediciones por caso, errores, limitaciones y propuestas | Informe, pp. 13–17; `docs/resultados/escenarios.csv` | Entregado |
| Producto 7. Presentación grupal y dominio por todos los integrantes | 14 diapositivas, notas y guion distribuible | `docs/presentacion/` | Material entregado; presentación y participación pendientes |
| Valoración. Pertinencia del proceso | Dispersión, fechas y horarios identificados | Informe pp. 4–5 | Evidencia preparada para evaluación docente |
| Valoración. Calidad del flujo y uso crítico de IA | Diagramas, correcciones verificables y revisión a completar | `docs/diagramas/revision.md` | Parcial hasta revisión del equipo |
| Valoración. Comprensión de la IA agéntica e integración de componentes | Bucle y decisiones observables | Informe pp. 3, 9–10; Historial | Evidencia preparada |
| Valoración. Justificación tecnológica | Selección vinculada a tarea de interpretación y ejecución local | Informe p. 11; prueba Ollama | Evidencia preparada |
| Valoración. Demostración y análisis crítico | Pruebas reales y ausencia de inferencia estadística sobre el ahorro | Informe pp. 13–17 | Evidencia preparada |
| Valoración. Trabajo colaborativo | Guion y distribución editable de responsabilidades | `docs/presentacion/guion.md` | Pendiente de ejecución por el equipo |

## Encargo ampliado

| Requisito | Implementación | Archivo o evidencia | Estado |
|---|---|---|---|
| 1–2. Proyecto universitario completo y problema académico | HTML original, app local y paquete académico | README e informe | Entregado con pendientes identificados |
| 3. Stack local, proveedores configurables, secretos y simulación visible | React, TypeScript, Vite, CSS propio, Node, Express, SQLite, Lucide, Ollama y compatible | package.json, .env.example, agent/providers.js, capturas y ollama.json | Verificado; adaptador compatible probado con un doble HTTP |
| 4. Diseño profesional en español, temas, navegación, métricas, gráficos y notificaciones | Navegación lateral, resumen, barras, avisos y modo oscuro | frontend/src; capturas 01, 06–08 | Verificado en Chromium |
| 5A. Dashboard | Pendientes, completadas, urgentes, exámenes, entregas, progreso, horas, recomendación, historial y semana | frontend/src/main.tsx; captura 01 | Implementado; inspección y E2E |
| 5B. Interfaz conversacional y estados | Conversación persistente, llamadas, resultados y aprobación vinculada | frontend/src/agent.tsx; capturas 03–05, ollama.json | Verificado |
| 5C. Actividades | CRUD, confirmación, tipos, materia, fecha, prioridad, esfuerzo, subtareas, lista, búsqueda, filtro y tablero | frontend/src/forms.tsx; tests/browser.js | Verificado en recorrido funcional |
| 5D. Calendario | Mes/semana/día, clases, entregas, reservas, primera disponibilidad y reprogramación | frontend/src/calendar.tsx; captura 02; escenario 3 | Verificado localmente; OAuth solo investigado |
| 5E. Materias | Nombre, docente ficticio, color, clase semanal, vinculaciones, progreso y entrega siguiente | frontend/src/forms.tsx y main.tsx; pruebas de navegador | Implementado y ejercitado |
| 5F. Planificador | Distribución por prioridad, esfuerzo y disponibilidad; alternativas, topes, conflictos y revisión | agent/planner.js, tests/domain.test.js, escenarios 3 y 5 | Verificado |
| 5G. Aprobaciones | Datos usados, motivo, cambios, aprobar, corregir y rechazar con bloqueo en backend | agent/engine.js; tests/browser.js y controles.js | Verificado |
| 5H. Historial | Solicitud, objetivo, hora, llamadas, resultado, decisión, errores y nueve estados posibles | backend/store.js, agent/engine.js; captura 05 | Verificado por traza de ejecución |
| 5I. Configuración | Selección de proveedor y modelo, entorno, días y franja, límite, tema, permisos, integraciones y JSON | main.tsx; .env.example; pruebas de navegador | Implementado; exportación y persistencia probadas |
| 6. Ciclo, herramientas estructuradas, límites, errores y duplicación | 19 contratos, catálogo acotado, tiempo máximo, transacciones y control al reintentar | docs/herramientas.json; tests/{model,controles,scenarios}.js | Funciones reales y simulación explícita |
| 7. Nueve componentes | Rol íntegro y mapeo entre funciones y responsabilidades | agent/system.txt; informe p. 9; matriz docente anterior | Implementado y documentado |
| 8. Base, migraciones y restauración | Catorce tablas por perfil, datos ficticios y restablecimiento aislado | database/001-inicial.sql, backend/store.js, integracion.json | Verificado |
| 9. Demostración simultánea e interactiva | Entrada, traza, panel de flujo, propuesta y registros afectados; reinicio | frontend/src/agent.tsx; capturas 03–04 | Verificado |
| 10. Seis escenarios | Alta, aclaración, colisión, duplicado, rechazo y fallo inducido | docs/resultados/escenarios.json y .csv | Seis verificados con selector simulado |
| 11. Cinco diagramas y evidencia del prompt | Archivos Mermaid, PNG en escala 2× y SVG; registro de correcciones | docs/diagramas y docs/prompts | Exportados; validación universitaria pendiente |
| 12. Informe DOCX y PDF con estructura académica | Portada editable, índice, fundamentos, proceso, diseño, selección, pruebas, conclusiones y anexos | docs/informe | Entregado |
| 13. Análisis con entradas, esperados, observados, herramientas, estado, tiempos, errores y correcciones | Tabla única CSV y tablas de detalle en el informe | docs/resultados/escenarios.csv; informe pp. 14–16 | Verificado; comparación con estudiantes pendiente |
| 14. PPTX, notas y guion grupal adaptable | 14 diapositivas con capturas y diagramas; recorrido para la defensa | docs/presentacion | Entregado |
| 15. Seguridad y diseño responsable | Loopback, comprobaciones de origen y token, lista de funciones, claves fuera del cliente y propuesta supervisada | backend/server.js, agent/engine.js, tests/controles.js | Verificado dentro del alcance local |
| 16. Compilación, pruebas unitarias, integración, persistencia, error, E2E y responsive | TypeScript/Vite, node:test y Chromium en tres anchos; muestras visuales | tests, docs/evidencias, docs/resultados | Verificado en los recorridos registrados; cobertura combinatoria no exhaustiva |
| 17. Organización, instrucciones y scripts de Windows | Árbol de proyecto, instalación, inicio, configuración y diagnóstico | README.md, instalar.bat, iniciar.bat | Entregado |
| 18–19. Entregables verificables y matriz | Localización de fuentes, materiales y evidencia | README y esta matriz | Entregado; revisión humana, exposición y OAuth identificados |

