"""Genera el informe editable y la tabla de resultados a partir de las evidencias."""
from pathlib import Path
import csv, json
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from PIL import Image

root=Path(__file__).resolve().parents[1]
docs=root/'docs'
read=lambda p: json.loads((docs/'resultados'/p).read_text('utf-8'))
cases=read('escenarios.json')
live=read('ollama.json')
with (docs/'resultados'/'escenarios.csv').open('w',encoding='utf-8-sig',newline='') as f:
    writer=csv.DictWriter(f,fieldnames=cases[0].keys())
    writer.writeheader()
    writer.writerows([{**r,'herramientas':' → '.join(r['herramientas'])} for r in cases])
doc=Document()
sec=doc.sections[0]
sec.page_width=Cm(21);sec.page_height=Cm(29.7)
sec.top_margin=Cm(2);sec.bottom_margin=Cm(1.8);sec.left_margin=Cm(2.3);sec.right_margin=Cm(2.3)
styles=doc.styles
for n,size,color in [('Normal',11,'25352F'),('Heading 1',20,'204D3B'),('Heading 2',14,'315B49'),('Title',33,'171E1A')]:
    st=styles[n];st.font.name='Calibri';st.font.size=Pt(size);st.font.color.rgb=RGBColor.from_string(color)
    st.paragraph_format.space_after=Pt(5)
styles['Normal'].paragraph_format.line_spacing=1.12
footer=sec.footer.paragraphs[0];footer.alignment=2
footer.add_run('StudyAgent AI     ·     ').font.size=Pt(9)
fld=OxmlElement('w:fldSimple');fld.set(qn('w:instr'),'PAGE');footer._p.append(fld)
def h(s): doc.add_heading(s,1)
def h2(s): doc.add_heading(s,2)
def p(s): doc.add_paragraph(s)
def note(s):
    pp=doc.add_paragraph();r=pp.add_run(s);r.italic=True;r.font.size=Pt(9);r.font.color.rgb=RGBColor.from_string('466150')
def page(): doc.add_page_break()
def table(head,rows,widths=None,size=10):
    t=doc.add_table(rows=0,cols=len(head));t.autofit=False
    if widths:
        for c,w in zip(t.columns,widths):c.width=Cm(w)
    for i,row in enumerate([head,*rows]):
        cells=t.add_row().cells
        for j,(cell,v) in enumerate(zip(cells,row)):
            if widths:cell.width=Cm(widths[j])
            shade=OxmlElement('w:shd');shade.set(qn('w:fill'),'285440' if i==0 else 'EBF1EB' if i%2 else 'F7F9F5');cell._tc.get_or_add_tcPr().append(shade)
            par=cell.paragraphs[0];par.paragraph_format.space_after=Pt(3);par.paragraph_format.space_before=Pt(3)
            run=par.add_run(str(v));run.bold=i==0;run.font.size=Pt(size)
            if i==0:run.font.color.rgb=RGBColor.from_string('FFFFFF')
    return t
def fig(path,caption,w=16.1,height=14):
    file=docs/path
    with Image.open(file) as im:a,b=im.size
    par=doc.add_paragraph();par.alignment=1
    par.add_run().add_picture(str(file),width=Cm(min(w,height*a/b)))
    note(caption)
def source(name,url):
    para=doc.add_paragraph();para.add_run(name+'  ').bold=True;para.add_run(url)

doc.add_paragraph('Caso de estudio de inteligencia artificial agéntica',style='Subtitle')
doc.add_paragraph('StudyAgent AI',style='Title')
p('Gestión y planificación académica con herramientas y supervisión humana')
p('El prototipo transforma una solicitud de estudio en una consulta o una propuesta revisable. Este informe sigue el caso desde el mensaje inicial hasta la escritura en la agenda y examina qué sucede ante información incompleta, conflictos y rechazos.')
doc.add_paragraph()
table(['Datos de presentación','Completar por el equipo'],[['Universidad','[Universidad]'],['Asignatura','[Asignatura]'],['Docente','[Docente]'],['Integrantes','[Nombres de los integrantes]'],['Fecha de entrega','[Fecha]']],[5,11])
page();h('Índice')
index=[('Introducción, objetivos y fundamentos',3),('Problema, contexto y participantes',4),('Proceso actual y dificultades',5),('Solución y flujo automatizado',6),('Secuencia de funcionamiento',7),('Prompt y revisión de los diagramas',8),('Diseño y nueve componentes',9),('Arquitectura del sistema',10),('Selección de modelos y herramientas',11),('Diseño responsable y prototipo',12),('Escenarios y evidencias',13),('Resultados de los casos 1 a 3',14),('Resultados de los casos 4 a 6',15),('Pruebas con el modelo y beneficios esperados',16),('Limitaciones, mejoras y conclusiones',17),('Referencias y anexos',18)]
table(['Contenido','Página'],index,[13,3],10)
page();h('Introducción');p('En una semana con proyectos y exámenes, conocer una fecha de entrega resuelve solo una parte del trabajo. El estudiante también necesita identificar la materia, estimar el esfuerzo, comprobar sus clases y decidir cuándo estudiar. Una agenda puede mostrar un conflicto; para resolverlo, alguien debe proponer un cambio y revisar sus consecuencias.')
h2('Objetivo general');p('Organizar actividades universitarias mediante un agente que interprete solicitudes, consulte el estado de la agenda y prepare cambios verificables bajo supervisión del estudiante.')
h2('Objetivos específicos');p('Reconocer datos faltantes y duplicados; distribuir sesiones dentro de la disponibilidad declarada; conservar la decisión humana y relacionarla con los cambios persistidos. Evaluar estas capacidades mediante casos reproducibles y una prueba independiente con un modelo local.')
h2('Fundamentos de IA agéntica');p('Un objetivo orienta el siguiente paso. Después de consultar el calendario, por ejemplo, el agente puede reservar un intervalo, buscar otro o preguntar al estudiante si acepta acortar la sesión. La respuesta de la herramienta aporta información que modifica el recorrido.')
h2('Chatbot, automatización y agente')
table(['Enfoque','Ante una sesión solicitada a las 15:00'],[['Chatbot','Explica cómo organizar la sesión. La persona consulta la agenda.'],['Automatización tradicional','Aplica condiciones prescritas a un formulario con campos conocidos.'],['Agente con herramientas','Interpreta la petición, consulta los datos, recibe el conflicto y prepara una alternativa para revisión.']],[4.4,11.6])
page();h('Problema y contexto');p('El caso analiza una práctica universitaria verosímil. El docente anuncia una actividad en un aula virtual, un mensaje o una clase. El estudiante transcribe los datos a su agenda y estima el tiempo restante. Varias materias compiten por los mismos intervalos. La proximidad de un examen puede pasar inadvertida si sus datos quedaron en otra plataforma.')
h2('Participantes y decisiones')
table(['Participante','Responsabilidad en el proceso'],[['Docente','Comunica condiciones y fecha de entrega. Resuelve dudas académicas fuera del prototipo.'],['Estudiante','Introduce o corrige datos, declara disponibilidad, revisa propuestas y completa actividades.'],['Agente','Interpreta el objetivo, consulta información y solicita aprobación.'],['Aplicación local','Valida, registra y conserva la agenda y las evidencias de cada decisión.']],[4,12])
h2('Entradas y salidas');p('El evento inicial es un nuevo compromiso o un cambio de disponibilidad. Las entradas incluyen el mensaje, la materia, el plazo, la estimación de minutos, las clases y los bloques existentes. Las salidas posibles son una consulta resuelta, una pregunta de aclaración, una propuesta pendiente o un cambio autorizado con su registro.')
p('El prototipo recibe el texto que introduce el estudiante. El correo, el aula virtual y los mensajes sirven como fuentes del proceso manual. La importación automática de esas plataformas queda fuera del alcance probado.')
page();h('Proceso actual');fig('diagramas/01-proceso-actual.png','Figura 1. El estudiante reúne los datos, resuelve dudas y reserva tiempo manualmente.',height=16.4)
h2('Dificultades identificadas');p('La copia manual puede crear dos registros de la misma actividad. Consultar las clases después de asignar un bloque obliga a reprogramarlo. Cuando falta una fecha, cualquier prioridad calculada sobre una suposición puede desplazar una entrega más urgente.')
page();h('Propuesta de solución');p('El estudiante conserva la decisión sobre su agenda. El sistema consulta materias, calcula prioridad, prepara bloques con tiempo disponible y muestra el motivo de cada cambio. Las excepciones tienen salidas explícitas.')
fig('diagramas/02-proceso-automatizado.png','Figura 2. Flujo propuesto y realizado por el prototipo. La API compatible es una alternativa configurable.',height=19)
page();h('Secuencia de funcionamiento')
fig('diagramas/05-secuencia.png','Figura 3. Mensajes, consulta, propuesta y resolución humana durante el alta de un proyecto.',height=14)
p('El registro pendiente identifica la ejecución que lo creó. La interfaz envía la decisión al servidor. Este vuelve a consultar la actividad y el horario en la misma transacción que escribe la modificación. Si encuentra una contradicción, conserva el borrador para su corrección.')
h2('Condiciones de finalización');p('Una consulta concluye al disponer de un resultado verificable. Una propuesta espera decisión. Una aclaración conserva el contexto para otro turno. El rechazo y los fallos se registran como salidas diferenciadas.')
page();h('Prompt utilizado para los diagramas');p('El equipo puede contrastar el siguiente encargo con la fuente literal completa conservada en docs/prompts/diagramas.txt. Las frases siguientes son extractos textuales del encargo entregado a la IA.')
raw=(docs/'prompts/diagramas.txt').read_text('utf-8')
for line in [x.strip() for x in raw.splitlines() if x.startswith('Genera ') or x.startswith('Representa ') or x.startswith('Exporta ') or x.startswith('Guarda ') or x.startswith('Es obligatorio') or x.startswith('Documenta ')]: p('«'+line+'»')
h2('Correcciones y revisión del equipo');p('Se añadió el proveedor opcional al flujo automatizado, se orientó verticalmente el ciclo para facilitar la lectura impresa y se corrigió la flecha de rechazo para que atravesara el backend. Las fuentes Mermaid permiten cambiar decisiones y responsables y volver a exportar.')
note('Pendiente de revisión por integrantes. Registrar observaciones, fecha y conformidad en docs/diagramas/revision.md.')
page();h('Diseño del agente');p('El agente organiza compromisos académicos dentro del perfil activo. Las herramientas exponen operaciones tipadas. El estudiante puede revocar el permiso de proponer cambios desde la configuración.')
h2('Nueve componentes aplicados')
components=[('1. Objetivo','Ordenar las entregas y reservar tiempo disponible bajo supervisión.'),('2. Modelo','Qwen3.5-4B interpreta el mensaje y selecciona una herramienta por Ollama.'),('3. Instrucciones','El prompt exige datos verificables, aclaraciones, fechas locales y aprobación humana.'),('4. Herramientas','Funciones para materias, búsqueda, prioridad, conflictos, borradores y escritura autorizada.'),('5. Memoria','SQLite conserva conversación, contexto pendiente, agenda, preferencias y auditoría.'),('6. Planificación','El motor decide entre preguntar, recuperar datos, proponer una actualización o buscar otro intervalo.'),('7. Orquestación','Un bucle despacha herramientas, registra estados y termina ante respuesta, espera o error.'),('8. Evaluación','Valida esquemas, fechas, duplicados, topes y solapamientos; revalida al aprobar.'),('9. Intervención humana','El estudiante aprueba, modifica o rechaza. La escritura definitiva queda fuera del catálogo del modelo.')]
table(['Componente','Aplicación observable'],components,[4.3,11.7])
h2('Ejemplo de interacción');p('Ante una petición de registrar un proyecto sin fecha, la herramienta consulta las materias y abre una espera. La siguiente respuesta completa el contexto. El cálculo de prioridad y la creación del borrador se realizan con el plazo ya disponible.')
page();h('Arquitectura del sistema');fig('diagramas/03-arquitectura.png','Figura 4. La API vincula las operaciones con un único espacio local.')
h2('Memoria y separación de espacios');p('Cada perfil tiene su propia base SQLite. La migración inicial define catorce entidades para perfiles, materias, actividades, subtareas, eventos, sesiones, conversaciones, mensajes, ejecuciones, llamadas, aprobaciones, preferencias, avisos y auditoría. El identificador de ejecución enlaza la solicitud con las llamadas y la decisión.')
p('El perfil ficticio puede restaurarse sin abrir la base personal. Las operaciones manuales y las decisiones humanas se ejecutan en transacciones. Un índice único refuerza la detección de duplicados. El esquema de entrada y la respuesta común de las herramientas están disponibles en docs/herramientas.json.')
page();h('Selección y justificación de modelos');p('Se eligió Qwen3.5-4B, desarrollado por el equipo Qwen de Alibaba y distribuido en Ollama con la etiqueta qwen3.5:4b. La tarea requiere comprender español, extraer campos y solicitar herramientas estructuradas. En este equipo estaba instalada la variante de 4B; esto permitió probarla con datos ficticios sin transferir la conversación a un proveedor remoto.')
h2('Herramientas y plataformas')
table(['Plataforma y responsable','Justificación y alcance'],[['Ollama · proyecto Ollama','Sirve el modelo localmente por HTTP y entrega las llamadas de herramienta.'],['React · equipo React / Meta; Vite · proyecto Vite','Interfaz conversacional y formularios. TypeScript comprueba tipos y Vite genera una compilación local.'],['Node.js y Express · sus proyectos de código abierto','Validación y control de permisos en un único servidor del equipo.'],['SQLite · proyecto SQLite','Transacciones locales y reapertura de datos sin instalar un servidor de bases.'],['Mermaid y Playwright · Mermaid y Microsoft','Fuentes editables de flujos y pruebas en navegador con capturas verificables.']],[6,10],9.5)
h2('Costos, disponibilidad y limitaciones');p('La ficha del modelo indica licencia Apache 2.0. La inferencia local no tiene tarifa por token ni exige una clave de API. Consume almacenamiento, memoria, cómputo y electricidad. Su latencia depende del hardware y de si el modelo ya está cargado. Un endpoint compatible puede aportar capacidad remota; requiere evaluar su coste y tratamiento de datos. Los escenarios preparados se pueden repetir sin disponer del modelo.')
page();h('Diseño responsable');p('La aplicación escucha en loopback y exige un token local para las escrituras. El modelo recibe un catálogo cerrado. Los mensajes, nombres de actividades y documentos son datos no confiables. Las claves del proveedor compatible se leen en el backend. Una instrucción dentro del texto no puede habilitar un escritor ni resolver una aprobación.')
h2('Implementación del prototipo');fig('evidencias/01-resumen.png','Figura 5. Resumen de la agenda ficticia capturado durante la prueba de navegador.',height=10)
p('El resumen calcula entregas, progreso y minutos por semana desde la base del perfil. El calendario cruza actividades con clases y sesiones. Las pantallas del agente, planificador y aprobaciones comparten la ejecución registrada. Las preferencias establecen días, franja de estudio y máximo diario.')
h2('Control de ejecución');p('El servidor limita cada solicitud a siete decisiones del proveedor, 32 llamadas del ejecutor y 120 segundos. Un fallo del modelo o la herramienta queda en el historial. Alterar un intervalo obliga a revalidar el plan antes de escribir.')
page();h('Escenarios de prueba');p('Se restauró la agenda ficticia antes de cada caso. Cada prueba envió solicitudes a la API HTTP local, comprobó el estado de la ejecución y leyó la agenda después. Para los seis casos se eligió el intérprete simulado, de modo que las entradas fueran reproducibles. SQLite, la detección de conflictos y las transacciones se ejecutaron realmente.')
h2('Evidencias de funcionamiento');fig('evidencias/03-propuesta.png','Figura 6. La propuesta figura como pendiente después de consultar las materias y el calendario.',height=10)
p('Playwright recorrió las pantallas a 1440, 768 y 390 píxeles. En el caso de aprobación, modificó la duración a 105 minutos y verificó el valor guardado. Las pruebas de integración reabrieron la base, comprobaron el aislamiento del perfil personal y el bloqueo de una escritura sin el token local.')
note('Método de medición. Los tiempos incluyen petición, herramientas, resolución y lecturas de verificación dentro del intervalo instrumentado. Excluyen restauración inicial y espera humana. Son observaciones individuales.')
for start in [0,3]:
    page();h('Análisis de resultados' if start==0 else 'Resultados de los casos alternativos')
    for r in cases[start:start+3]:
        h2(r['escenario'])
        rows=[['Entrada',r['entrada']],['Esperado',r['esperado']],['Observado',r['obtenido']],['Herramientas',', '.join(r['herramientas'])],['Estado y tiempo',r['estado']+' · '+str(r['ms'])+' ms'],['Error y corrección',r['errores']+' '+r['correccion']]]
        table(['Campo','Registro de prueba'],rows,[3.5,12.5],8.7)
page();h('Resultados con el modelo real');p('Se realizaron dos solicitudes adicionales mediante el adaptador Ollama. El modelo eligió la herramienta y recibió su resultado. En la segunda consulta se verificaron la materia, el plazo y la duración de la propuesta.')
for r in live:
    h2(r['state']);p(r['input']);p('Resultado observado. '+r['summary']+' Tiempo de la petición: '+str(r['ms'])+' ms.');note('Herramientas: '+', '.join(r['tools']))
h2('Interpretación');p('La comprobación de un conflicto y la resolución de un rechazo demuestran que el resultado depende del estado de la agenda y de la intervención humana. Dos mensajes reales constituyen una prueba de integración del modelo. Para estimar precisión de extracción haría falta un corpus de solicitudes variadas, anotado por evaluadores.')
h2('Beneficios esperados');p('La reutilización de datos de materia y horario puede reducir la transcripción y facilitar el seguimiento de pendientes. La consulta previa evita comprometer dos veces el mismo intervalo en los casos probados. No se hizo una comparación cronometrada con estudiantes: el tiempo de una petición HTTP no mide ahorro académico.')
page();h('Errores y limitaciones');p('En la primera prueba con Ollama, el modelo consultó los pendientes y cerró con texto libre. El motor trató ese cierre como error. Se ajustó el adaptador para finalizar con el resultado verificable de la herramienta previa y se repitió la prueba. Un cierre sin herramienta previa sigue produciendo error.')
p('El simulador reconoce un subconjunto de expresiones en español. En ambos modos un título parecido escrito con otras palabras puede eludir la detección de duplicados. El planificador utiliza intervalos de 15 minutos, una ventana semanal y un orden voraz. Una carga superior a la disponibilidad produce minutos sin asignar.')
h2('Propuestas de mejora');p('Evaluar extracción con mensajes anonimizados y consentimiento, medir el proceso manual con un diseño cruzado y probar la planificación en semanas saturadas. Ampliar la política de coincidencia de títulos y habilitar preferencias por día. Para Google Calendar, comenzar con consulta de disponibilidad mediante OAuth y registrar el consentimiento y la revocación.')
h2('Conclusiones');p('El prototipo conecta la interpretación de una solicitud con operaciones reales sobre la agenda. La distinción entre proponer y aprobar es observable en la base: una propuesta pendiente tiene su propio registro; la actividad solo aparece al aprobar. Las pruebas sostienen esa conclusión para los casos medidos. La utilidad cotidiana, la generalización lingüística y la participación del equipo requieren evaluación adicional.')
page();h('Referencias oficiales')
for n,u in [('Qwen · ficha de Qwen3.5-4B','https://huggingface.co/Qwen/Qwen3.5-4B'),('Ollama · modelo distribuido','https://ollama.com/library/qwen3.5:4b'),('Ollama · uso de herramientas','https://docs.ollama.com/capabilities/tool-calling'),('Node.js · interfaz SQLite','https://nodejs.org/api/sqlite.html'),('Vite · compilación','https://vite.dev/guide/'),('Google · permisos de Calendar','https://developers.google.com/workspace/calendar/api/auth'),('Google · OAuth para aplicaciones instaladas','https://developers.google.com/identity/protocols/oauth2/native-app'),('React, Express, Mermaid y Playwright','https://react.dev/ · https://expressjs.com/ · https://mermaid.js.org/ · https://playwright.dev/')]:source(n,u)
p('Material de la asignatura. IA Agéntica: del proceso al agente inteligente. Copia local en docs/fuentes/actividad-original.html.')
h2('Anexos');p('Los cinco diagramas completos, sus fuentes editables y el registro de revisión se encuentran en docs/diagramas. El prompt literal está en docs/prompts y el rol operativo en agent/system.txt. La matriz, los tiempos y los resultados independientes del modelo están en docs/resultados. El guion de exposición acompaña al PowerPoint.')
fig('diagramas/04-ciclo-agentico.png','Figura 7. Ciclo de percepción, planificación, actuación y evaluación. Versión ampliable en el SVG del anexo.',height=8.4)
doc.save(docs/'informe'/'StudyAgent AI.docx')

