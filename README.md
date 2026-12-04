# StudyAgent AI

Sistema local de gestión y planificación académica con herramientas, memoria persistente y aprobación humana. Abre **Resumen** para consultar entregas o **Demostración académica** para recorrer los seis escenarios de la asignatura.

## Inicio en Windows

Requiere Node.js 24 o superior con npm. Se comprobó con Node 26.13.1. Dentro de esta carpeta, ejecuta `instalar.bat` una vez y después `iniciar.bat`. Abre **http://127.0.0.1:4317**. Para cerrar la aplicación, presiona Ctrl+C en la consola del servidor. El navegador y el servidor deben estar en el mismo equipo.

Equivalente en PowerShell:

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd start
```

El build verifica TypeScript y compila React con Vite. Express sirve la interfaz y la API desde el mismo origen. SQLite está incluido en Node. Se usa CSS con variables y media queries para gestionar el tema y las vistas adaptables sin incorporar un compilador de estilos adicional.

## Perfiles y proveedores

El selector lateral permite alternar entre **Perfil de demostración** y **Mi espacio personal**. La demostración arranca con datos ficticios e interpretación simulada por reglas. Cada espacio tiene su propio archivo SQLite. Reiniciar una demostración restaura solo el perfil ficticio. El espacio personal comienza vacío y usa Ollama inicialmente. Crea materias y actividades desde sus pantallas o selecciona simulación en Configuración.

* **Ollama local.** Instala Ollama si es necesario, ejecuta `ollama pull qwen3.5:4b` y comprueba `ollama list`. Si el servicio está detenido, ábrelo o ejecuta `ollama serve`. En Configuración selecciona Ollama y guarda el modelo. El modelo se ejecuta en tu equipo. La descarga se hace una vez y puede requerir varios GB.
* **Endpoint compatible.** Copia `.env.example` a `.env`, edita `COMPATIBLE_URL`, `COMPATIBLE_MODEL` y, si procede, `COMPATIBLE_API_KEY`. El servidor añade `/chat/completions` al URL base. Reinícialo y elige el proveedor y el modelo en Configuración. Esta vía comparte mensajes y resultados con el endpoint que configures. El proyecto no requiere una cuenta de pago. Un proveedor comercial puede cobrar de acuerdo con tu cuenta.
* **Simulación.** Funciona sin conexión al modelo. Reconoce expresiones y fechas acotadas y utiliza las herramientas y las mismas validaciones de la aplicación. Los botones de los escenarios fuerzan este modo para que los resultados sean repetibles. Para una prueba real, selecciona Ollama y escribe en **Agente**. Ante fallo del proveedor se muestra un error.

En **Agente**, el botón **Usar IA local** cambia el espacio de simulación a Ollama. Puedes empezar por «¿Cómo me puedes ayudar?», seguir con «Tengo media hora, ¿qué pendiente merece atención?» y preguntar por el motivo. El chat usa los mensajes recientes y consulta la agenda cuando necesita tus datos. Las propuestas se revisan en Aprobaciones. La pantalla **Demostración académica** mantiene sus escenarios reproducibles por reglas.

Puedes pedir «Agrega este viernes Cálculo I a mi calendario de 8pm a 9pm», revisar el horario y aprobarlo. «¿Qué clases tengo hoy?» reúne las clases semanales de Materias y las puntuales del calendario. «¿Qué tarea vence antes?» muestra el próximo vencimiento y señala las entregas atrasadas. Estas consultas directas también funcionan sin conexión al modelo.

## Dictado del chat

En **Agente**, pulsa el micrófono junto a **Enviar** y concede el permiso del navegador. Cuando aparezca **Escuchando…**, habla en español. Las palabras se añaden al final del borrador y se ajustan a medida que se reconoce la frase. El panel muestra la última palabra y un combo que cuenta las palabras del dictado actual. Pulsa **Detener dictado** y elige **Modificar** o **Enviar al chat**. Puedes volver al chat con el borrador usando la cruz o la tecla Esc.

El reconocimiento se ejecuta en el navegador. StudyAgent sirve el modelo español desde el equipo al primer uso (unos 40 MB). El audio se procesa en memoria. Abre la aplicación en localhost o HTTPS y usa un navegador con AudioWorklet y acceso al micrófono.

El archivo de voz contiene el modelo `vosk-model-small-es-0.42` de Alpha Cephei, reempaquetado para vosk-browser con licencia Apache 2.0. [Catálogo oficial de modelos](https://alphacephei.com/vosk/models) · [Licencia incluida](frontend/public/voz/LICENSE.txt)

## Exposición

Abre Demostración académica, pulsa **Reiniciar demo** y elige un escenario. Revisa la entrada, ejecuta, abre las llamadas y comprueba la decisión. En el segundo caso responde con una fecha futura ISO. En el quinto, rechaza el cambio y compara las sesiones. Las fechas se calculan a partir del día en Managua. El [guion](docs/presentacion/guion.md) indica el orden sugerido y cómo repartir la exposición.

## Pruebas y reproducción

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run test:e2e
npm.cmd run test:voice
npm.cmd run test:model
node tests/conversacion-modelo.js
node scripts/diagramas.js
```

Las pruebas crean bases temporales independientes. E2E necesita Chrome o Chromium. En Windows detecta Chrome en su ubicación habitual. También puedes definir `CHROME_PATH` o ejecutar `npx.cmd playwright install chromium`. La prueba de modelo necesita Ollama y el modelo local descargado. Cada ejecución actualiza sus propios resultados y capturas. Los tiempos varían según el equipo, la carga y el estado del modelo.

## Archivos de entrega

| Material | Ubicación |
|---|---|
| Informe editable y PDF | `docs/informe/` |
| PowerPoint y guion adaptable | `docs/presentacion/` |
| Cinco diagramas, PNG, SVG y Mermaid | `docs/diagramas/` |
| Capturas de Playwright | `docs/evidencias/` |
| Mediciones, pruebas y matriz | `docs/resultados/` |
| HTML original y prompts | `docs/fuentes/`, `docs/prompts/`, `agent/system.txt` |
| Arquitectura y contratos | `docs/tecnica.md`, `docs/herramientas.json` |

## Solución de problemas

| Síntoma | Acción |
|---|---|
| Node no reconoce node:sqlite | Comprueba `node -v` e instala Node 24 o posterior. Abre una nueva terminal. |
| Pantalla inicial no disponible | Ejecuta la compilación en la raíz y comprueba que existe `dist/index.html`. |
| Puerto ocupado | Usa el servidor que ya está abierto o cambia `PORT` en `.env` y abre el puerto indicado por la consola. |
| Error del proveedor | Comprueba `ollama list`, nombre exacto y dirección. Reintenta desde Agente o cambia a simulación. |
| Un bloque no se puede aprobar | Consulta sus clases, fecha límite, máximo diario y sesiones ya ocupadas. Modifica la propuesta o solicita otra. |
| Una materia no se elimina | Reasigna o elimina primero sus actividades. |
| Aparecen datos de una demostración anterior | Reinicia el perfil ficticio antes de exponer. |
| Respaldo del espacio personal | Cierra el servidor y copia `database/local/`. Exportar JSON proporciona una copia legible. |

La fecha de entrega, institución, docente e integrantes de la portada quedan editables. La revisión del flujo por el equipo y la exposición oral requieren participación de sus integrantes.
