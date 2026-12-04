import {z} from 'zod';
import {isDeepStrictEqual} from 'node:util';
import {ensure,norm,today,offset,date,time,minute,clock,types,timestamp,saveActivity,log,activitySchema} from '../backend/store.js';
import {available,conflicts,ranked,priority,plan,occupied,classesOn,calendarConflicts} from './planner.js';
import {selectTool,simulated,system} from './providers.js';

const text=z.string().trim().min(1).max(240),id=z.number().int().positive(),mins=z.number().int().min(1).max(6000);
import {calendarRequest,cleanEventTitle,resolveEventDate} from './calendar-language.js';

const calendarItem=z.strictObject({title:text,category:z.enum(['Clase','Evento']),date,start:time,end:time});
const schemas={
 consultar_clases:{date:date.optional()},consultar_proxima_entrega:{},proponer_evento:calendarItem.partial().shape,crear_evento:{id},
 orientar_estudiante:{},
 listar_actividades:{},buscar_actividad:{query:text},consultar_materias:{},consultar_calendario:{date:date.optional()},
 consultar_disponibilidad:{from:date.optional(),until:date.optional(),minutes:mins.optional()},
 detectar_conflictos:{date,start:time,minutes:mins},calcular_prioridad:{due:date,minutes:mins},
 estimar_carga_academica:{},proponer_actividad:{title:text.optional(),subject:text.optional(),due:date.optional(),minutes:mins.optional(),type:z.enum(types).optional()},
 proponer_horario_estudio:{mode:z.enum(['sesion','semana']),date:date.optional(),start:time.optional(),minutes:mins.optional(),query:text.optional(),avoid:date.optional()},
 solicitar_informacion:{question:text},consultar_estado_aprobacion:{id},registrar_resultado:{},
 proponer_recordatorio:{title:text,date},solicitar_aprobacion:{},crear_actividad:{id},actualizar_actividad:{id},reprogramar_actividad:{id},crear_recordatorio:{id}
};
const descriptions={listar_actividades:'Consultar y ordenar pendientes por prioridad y vencimiento.',proponer_actividad:'Preparar el alta de una actividad; conserva los campos faltantes sin inventarlos.',proponer_horario_estudio:'Preparar sesiones de estudio. Usa semana para distribuir pendientes, sesion para una reserva.',registrar_resultado:'Finalizar la consulta usando los datos recuperados.',solicitar_informacion:'Pedir al estudiante el dato que falta.'};
descriptions.orientar_estudiante='Explicar cómo puedo ayudar con un ejemplo basado en los pendientes del estudiante.';
Object.assign(descriptions,{
 consultar_clases:'Listar las clases semanales y puntuales de un día, ordenadas por hora.',
 consultar_proxima_entrega:'Consultar las entregas pendientes con la fecha de vencimiento más cercana a partir de hoy y señalar atrasos.',
 proponer_evento:'Proponer una clase o un evento puntual en el calendario. Indica título, categoría Clase o Evento, fecha local, inicio y fin en HH:MM. No requiere una actividad previa.'
});
const internal=new Set(['crear_evento','solicitar_aprobacion','crear_actividad','actualizar_actividad','reprogramar_actividad','crear_recordatorio']);
export const tools=Object.entries(schemas).filter(([k])=>!internal.has(k)).map(([name,shape])=>({type:'function',function:{name,description:descriptions[name]||name.replaceAll('_',' '),parameters:z.toJSONSchema(z.strictObject(shape))}}));
const record=z.looseObject({id});
const interval=z.looseObject({start:time,minutes:mins});
const proposal=z.strictObject({id,kind:text,value:z.record(z.string(),z.json())});
const planning=z.strictObject({slots:z.array(interval),unplaced:z.array(z.object({title:text,minutes:mins}))});
const outputs={
 consultar_clases:z.array(interval),consultar_proxima_entrega:z.object({proximas:z.array(record),atrasadas:z.array(record)}),proponer_evento:proposal.nullable(),crear_evento:id,
 orientar_estudiante:z.object({pendientes:z.number().int().nonnegative(),primera:record.nullable()}),
 listar_actividades:z.array(record),buscar_actividad:z.array(record),consultar_materias:z.array(record),consultar_calendario:z.array(interval),
 consultar_disponibilidad:z.array(interval),detectar_conflictos:z.array(text),calcular_prioridad:z.enum(['Alta','Media','Baja']),estimar_carga_academica:z.number().int().nonnegative(),
 proponer_actividad:proposal.nullable(),proponer_horario_estudio:z.union([proposal,planning,z.null()]),proponer_recordatorio:proposal,
 solicitar_informacion:z.null(),consultar_estado_aprobacion:z.strictObject({id,state:text}),registrar_resultado:z.json(),solicitar_aprobacion:proposal,
 crear_actividad:z.strictObject({id}),actualizar_actividad:z.strictObject({id}),reprogramar_actividad:z.array(id),crear_recordatorio:id
};
const output=name=>z.strictObject({resumen:z.string(),datos:outputs[name]});
export const contracts=Object.fromEntries(Object.entries(schemas).map(([name,shape])=>[name,{entrada:z.toJSONSchema(z.strictObject(shape)),salida:z.toJSONSchema(output(name)),acceso:internal.has(name)?'Solo orquestador o decisión humana':'Modelo y simulador'}]));
const readable=a=>a.map(x=>x.title||x.name).slice(0,5).join(', ');
function step(s,run,state,summary){const r=s.get('runs',run);s.set('runs',run,{...r,state,summary,states:[...r.states,{state,at:timestamp()}]});}
function trace(s,run,name,args,operation){
 const start=performance.now();
 try{const result=output(name).parse(operation());s.add('calls',{run,name,args,result,ok:true,ms:+(performance.now()-start).toFixed(2)});return result;}
 catch(e){s.add('calls',{run,name,args,ok:false,error:e.message,ms:+(performance.now()-start).toFixed(2)});throw e;}
}
function result(resumen,datos=null){return {resumen,datos};}
function clean(args){return Object.fromEntries(Object.entries(args||{}).filter(([,v])=>v!==undefined&&v!==null&&v!==''));}
function checkDateLabels(reply,day){
 const relativeDays={'ayer':-1,'hoy':0,'mañana':1,'pasado mañana':2};
 return reply.replace(/(\d{4}-\d{2}-\d{2})\s*\((ayer|hoy|mañana|pasado mañana)\)/giu,
   (original,iso,label)=>iso===offset(day,relativeDays[label.toLowerCase()])?original:iso);
}
function question(ctx,q){return ctx.call('solicitar_informacion',{question:q});}
function propose(ctx,kind,value,reason,source){
 const {s,run}=ctx;ensure(s.get('preferences',1).allowProposals,'Las propuestas están desactivadas en Configuración.');
 return trace(s,run,'solicitar_aprobacion',{},()=>{
 const id=s.add('approvals',{run,kind,value,reason,source,state:'Pendiente',at:timestamp()});
 ctx.finish('Esperando aprobación',reason+' Revisa los cambios antes de aplicarlos.');
 return result('Propuesta guardada para revisión.',{id,kind,value});});
}
function execute(ctx,name,args){
 const {s,call}=ctx;
 switch(name){
 case 'consultar_clases':{
   s.set('runs',ctx.run,{...s.get('runs',ctx.run),calendarQuery:'clases'});
   const day=args.date||today(), classes=classesOn(s,day);
   const lines=classes.map(c=>c.start+'–'+clock(minute(c.start)+c.minutes)+' · '+c.title);
   return result(classes.length?'Tus clases del '+day+':\n'+lines.join('\n'):'No tienes clases registradas para el '+day+'.',classes);
 }
 case 'consultar_proxima_entrega':{
   const day=today(), pending=s.all('activities').filter(a=>!a.done).sort((a,b)=>a.due.localeCompare(b.due)||a.id-b.id);
   const upcoming=pending.filter(a=>a.due>=day), atrasadas=pending.filter(a=>a.due<day);
   const proximas=upcoming.filter(a=>a.due===upcoming[0].due);
   const titles=list=>list.map(a=>'«'+a.title+'»').join(', ');
   const due=proximas[0]?.due;
   let reply=due?(proximas.length===1?'La entrega más próxima es ':'Las próximas entregas son ')+titles(proximas)+(due===day?' para hoy':' para el '+due)+'.':'No tienes entregas pendientes con vencimiento desde hoy.';
   if(atrasadas.length)reply+=' Tienes '+atrasadas.length+' pendiente'+(atrasadas.length===1?'':'s')+' fuera de plazo. La más antigua es «'+atrasadas[0].title+'» ('+atrasadas[0].due+').';
   return result(reply,{proximas,atrasadas});
 }
 case 'proponer_evento':{
   const draft={category:'Clase',...args};
   const askFor=msg=>{s.set('runs',ctx.run,{...s.get('runs',ctx.run),calendarDraft:draft});return question(ctx,msg);};
   const requested=resolveEventDate(ctx.input,draft.date,ctx.day);
   if(requested.question){delete draft.date;return askFor(requested.question);}
   draft.date=requested.date;
   if(!draft.title)return askFor('¿Cómo se llama la clase o el evento?');
   if(!draft.date)return askFor('¿Qué día quieres agendar «'+draft.title+'»?');
   if(draft.start&&!draft.end)return askFor('¿A qué hora termina «'+draft.title+'»? Empieza a las '+draft.start+'.');
   if(draft.end&&!draft.start)return askFor('¿A qué hora empieza «'+draft.title+'»? Termina a las '+draft.end+'.');
   if(!draft.start||!draft.end||draft.end<=draft.start)return askFor('¿A qué hora empieza y termina «'+draft.title+'»? Por ejemplo, de 20:00 a 21:00 del mismo día.');
   const conflicts=calendarConflicts(s,{...draft,minutes:minute(draft.end)-minute(draft.start)});
   if(conflicts.length)return askFor('Ese horario no está disponible ('+conflicts.join(', ')+'). ¿Qué otra fecha u horario te sirve para «'+draft.title+'»?');
   return propose(ctx,'Agregar al calendario',draft,draft.category+' «'+draft.title+'» el '+draft.date+', de '+draft.start+' a '+draft.end+'.','Calendario local · una sola fecha.');
 }
 case 'orientar_estudiante':{
   const pending=call('listar_actividades',{}).datos;
   const first=pending[0];
   let example='Tu lista de pendientes está vacía. Si tienes una entrega en mente, dime su nombre y para cuándo es; con eso puedo preparar una propuesta.';
   if(first){
     const nextStep=first.due<today()?'Esa fecha ya pasó. ¿Sigue pendiente o ya la entregaste?':'Puedes preguntarme por qué va primero o pedirme que busque un hueco para estudiarla.';
     example='Por ejemplo, tienes «'+first.title+'», con fecha de entrega '+first.due+' y '+first.minutes+' minutos estimados. '+nextStep;
   }
   return result('Puedo ayudarte a decidir qué entrega atender primero, consultar tus clases y agendar una clase o un evento. '+example,{pendientes:pending.length,primera:first||null});
 }
 case 'consultar_materias':{const a=s.all('subjects');return result(a.length+' materias. '+readable(a),a);}
 case 'listar_actividades':{
   const pending=ranked(s);
   if(!pending.length)return result('Tu lista de pendientes está vacía.',pending);
   const [first,next]=pending;
   let reason='Es tu única actividad pendiente.';
   if(next){
     if(first.priority!==next.priority)reason='Tiene mayor prioridad que «'+next.title+'».';
     else if(first.due!==next.due)reason='«'+next.title+'» tiene la misma prioridad y vence más tarde, el '+next.due+'.';
     else if(first.minutes!==next.minutes)reason='Ambas vencen el mismo día con la misma prioridad y esta requiere más tiempo.';
     else reason='Comparte fecha, prioridad y duración con «'+next.title+'». Puedes empezar por cualquiera.';
   }
   const localDay=Date.parse(today());
   const withDeadlines=pending.map(a=>({...a,diasHastaEntrega:(Date.parse(a.due)-localDay)/86400000}));
   return result('Empezaría por «'+first.title+'». Su fecha de entrega es '+first.due+', tiene prioridad '+first.priority.toLowerCase()+' y requiere unos '+first.minutes+' minutos. '+reason,withDeadlines);
 }
 case 'buscar_actividad':{const a=s.all('activities').filter(x=>norm(x.title).includes(norm(args.query)));return result(a.length+' coincidencias.',a);}
 case 'consultar_calendario':{if(ctx.fault)throw new Error('Fallo simulado del calendario local.');return result('Calendario consultado para '+(args.date||today())+'.',occupied(s,args.date||today()));}
 case 'consultar_disponibilidad':{const a=available(s,args);return result(a.length+' días con un intervalo disponible.',a);}
 case 'detectar_conflictos':{const a=conflicts(s,args);return result(a.length?'Conflicto con '+a.join(', '):'Intervalo libre.',a);}
 case 'calcular_prioridad':return result('Prioridad calculada.',priority(args.due,args.minutes));
 case 'estimar_carga_academica':return result('Minutos pendientes de realización.',ranked(s).reduce((n,x)=>n+x.minutes,0));
 case 'consultar_estado_aprobacion':{const a=s.get('approvals',args.id);ensure(a,'Propuesta inexistente.');return result(a.state,{id:a.id,state:a.state});}
 case 'solicitar_informacion':ctx.finish('Esperando información',args.question);return result(args.question);
 case 'registrar_resultado':{ensure(ctx.last,'Consulta una herramienta antes de finalizar.');ctx.finish('Completado',ctx.last.resumen);return ctx.last;}
 case 'proponer_recordatorio':ensure(args.date>=today(),'La fecha ya pasó.');return propose(ctx,'Recordatorio',args,'Mostrar aviso el '+args.date+'.','Petición del estudiante');
 case 'proponer_actividad':{
 const subjects=call('consultar_materias',{}).datos;
 if(!args.title)return question(ctx,args.due?'¿Cómo se llama la entrega?':'¿Cómo se llama la entrega y para cuándo es?');
 if(!args.due)return question(ctx,'¿Cuál es la fecha de entrega? Puedes responder con AAAA-MM-DD.');
 ensure(args.due>=today(),'La fecha de entrega ya pasó.');
 const sub=subjects.find(x=>norm(x.name)===norm(args.subject||''));
 if(args.subject&&!sub)return question(ctx,'La materia no figura en el catálogo. ¿Qué materia registrada corresponde?');
 call('consultar_calendario',{date:args.due});
 const minutes=args.minutes||60;
 const level=call('calcular_prioridad',{due:args.due,minutes}).datos;
 const duplicate=call('buscar_actividad',{query:args.title}).datos.find(a=>a.subject===(sub?.id||null)&&norm(a.title)===norm(args.title));
 const value={title:args.title,type:args.type||'Tarea',subject:sub?.id||null,due:args.due,minutes,priority:level,done:duplicate?.done||false,subtasks:duplicate?s.all('subtasks').filter(x=>x.activity===duplicate.id).map(({title,done})=>({title,done})):[]};
 return propose(ctx,duplicate?'Actualizar actividad':'Crear actividad',duplicate?{...value,target:duplicate.id,original:duplicate,originalSubtasks:value.subtasks}:value,duplicate?'Existe una actividad con el mismo título y materia. Se propone actualizarla.':'Entrega identificada para el '+args.due+'.','Materia, calendario y vencimiento. '+(args.minutes?'Duración indicada por el estudiante.':'Estimación inicial editable de 60 minutos.'));
 }
 case 'proponer_horario_estudio':{
 const pending=call('listar_actividades',{}).datos;
 call('estimar_carga_academica',{});call('consultar_calendario',{date:args.date||today()});
 if(args.mode==='semana'){call('consultar_disponibilidad',{});const p=plan(s,args.avoid);
 if(!p.slots.length){ctx.finish('Completado',p.unplaced.length?'No hay espacio suficiente antes de las entregas.':'No se necesitan sesiones adicionales.');return result(s.get('runs',ctx.run).summary,p);}
 return propose(ctx,'Plan de estudio',p,'Distribuir '+p.slots.length+' bloques. '+p.unplaced.reduce((n,x)=>n+x.minutes,0)+' min quedan sin asignar.','Pendientes, sesiones existentes, clases, preferencias y fechas límite.');}
 let candidates=pending;
 if(args.query){const q=norm(args.query);candidates=pending.filter(a=>norm(a.title).includes(q)||norm(s.get('subjects',a.subject||0)?.name||'')===q);}
 if(candidates.length!==1)return question(ctx,'¿Para qué actividad deseas estudiar? '+readable(candidates.length?candidates:pending));
 const a=candidates[0],minutes=args.minutes||60;
 const from=args.date||today();const until=a.due;
 ensure(from<=until,'El intervalo solicitado es posterior a la entrega.');
 let slot=args.start?{date:from,start:args.start,minutes}:null,reason='Reservar tiempo disponible.';
 if(slot){const c=call('detectar_conflictos',slot).datos;if(c.length){reason='El horario coincide con '+c.join(', ')+'. Se propone otro intervalo.';slot=null;}}
 if(!slot)slot=call('consultar_disponibilidad',{from,until,minutes}).datos[0];
 if(!slot)return question(ctx,'No encuentro un bloque de esa duración antes de la entrega. ¿Quieres reducir los minutos o ampliar tu disponibilidad?');
 return propose(ctx,'Plan de estudio',{slots:[{...slot,title:a.title,activity:a.id}],unplaced:[]},reason,'Calendario local, materia, fecha de entrega y disponibilidad.');
 }
 default:throw new Error('Herramienta fuera de permisos.');
 }}
export async function runAgent(s,input,{fault=false,provider}={}){
 const p={...s.get('preferences',1)};if(provider)p.provider=provider;
 const history=s.all('messages').slice(-8),lastRun=s.all('runs').at(-1);
 const context=lastRun?.state==='Esperando información'?lastRun.context+'\n'+input:input;
 const run=s.add('runs',{input,context:context.slice(-4000),goal:'Interpretar la solicitud',provider:p.provider,model:p.provider==='simulado'?'Reglas de demostración':p.model,at:timestamp(),state:'Pendiente',summary:'',states:[{state:'Pendiente',at:timestamp()}]});
 s.add('messages',{conversation:1,role:'user',content:input,run});
 const ctx={s,run,input,day:today(),fault,last:null,finished:false,finish(state,msg){this.finished=true;step(s,run,state,msg);}};
 let count=0;const deadline=Date.now()+120000;
 ctx.call=(name,raw)=>{ensure(++count<=32&&Date.now()<deadline,'Se alcanzó el límite de ejecución.');ensure(Object.hasOwn(schemas,name)&&!internal.has(name),'Herramienta fuera de permisos.');
 return trace(s,run,name,raw,()=>execute(ctx,name,z.strictObject(schemas[name]).parse(clean(raw))));};
 try{
 step(s,run,'Analizando','Interpretando el objetivo.');
 const day=ctx.day;
 const direct=calendarRequest(input,lastRun?.state==='Esperando información'?lastRun.calendarDraft:null,lastRun?.calendarQuery,s.all('subjects'));
 const messages=[{role:'system',content:system+' En Managua, hoy es '+day+', mañana es '+offset(day,1)+' y pasado mañana es '+offset(day,2)+'.'},...history.map(({role,content})=>({role,content})),{role:'user',content:input}];
 for(let i=0;i<7&&!ctx.finished;i++){
 let choice;
 if(direct){
 const [name,args]=i?['registrar_resultado',{}]:direct;choice={name,args};
 }else if(p.provider==='simulado'){
 const [name,args]=i?['registrar_resultado',{}]:simulated(context,s.all('subjects'),s.all('activities'));choice={name,args};
 }else choice=await selectTool(p,messages,tools,AbortSignal.timeout(Math.max(1,deadline-Date.now())));
 if(choice.reply){
   if(!ctx.last)s.set('runs',run,{...s.get('runs',run),goal:'Responder la consulta del estudiante'});
   // A text reply is always read-only. A proposal or approval ends on its own backend receipt.
   const claimsAgendaWrite=/\b(?:he (?:creado|registrado|guardado|reservado|reprogramado|aprobado|eliminado)|registré|guardé|reservé|reprogramé|aprobé|eliminé|creé)\s+[^.!?\n]{0,65}\b(?:agenda|actividad|sesión|tarea|entrega|horario|bloque|planificación|recordatorio)\b/iu;
   if(claimsAgendaWrite.test(choice.reply)){
     ctx.finish('Completado','Tu agenda sigue igual. Para aplicar un cambio, indícame la actividad y el horario o la fecha que quieres proponer.');
     break;
   }
   // The backend is authoritative about approval status, including a read-only status check.
   const reply=ctx.lastTool==='consultar_estado_aprobacion'?ctx.last.resumen:checkDateLabels(choice.reply,day);
   ctx.finish('Completado',reply);
   break;
 }
 if(!i||choice.name.startsWith('proponer'))s.set('runs',run,{...s.get('runs',run),goal:descriptions[choice.name]||choice.name.replaceAll('_',' ')});
 step(s,run,'Consultando herramientas',choice.name);
 if(!direct&&choice.name==='proponer_evento'&&typeof choice.args?.title==='string'){
   choice.args={...choice.args,title:cleanEventTitle(choice.args.title)};
 }
 ctx.last=ctx.call(choice.name,choice.args);
 ctx.lastTool=choice.name;
 if(choice.assistant){messages.push(choice.assistant,{role:'tool',...(p.provider==='ollama'?{tool_name:choice.name}:{tool_call_id:choice.id}),content:JSON.stringify(ctx.last).slice(0,12000)});}
 }
 ensure(ctx.finished,'Se alcanzó el límite de iteraciones del modelo.');
 }catch(e){step(s,run,'Error',(e.name==='ZodError'?'Argumentos no válidos para la herramienta.':e.message)+' No se aplicaron cambios académicos.');}
 const r=s.get('runs',run);s.add('messages',{conversation:1,role:'assistant',content:r.summary,run});log(s,'Ejecución del agente',r.state,run);return r;
}
export const slotSchema=z.object({title:text,activity:id,date,start:time,minutes:mins,replace:id.optional(),original:z.object({}).passthrough().optional()}).strict();
export function decide(s,id,decision,modified){
 return s.tx(()=>{
 const a=s.get('approvals',id);ensure(a&&a.state==='Pendiente','La propuesta ya se resolvió o no existe.');
 const r=a.run;const value=modified||a.value;
 if(decision==='rechazar'){s.set('approvals',id,{...a,state:'Rechazada'});step(s,r,'Cancelado','Propuesta rechazada.');log(s,'Rechazo humano',a.kind,r);return;}
 ensure(decision==='aprobar'&&s.get('preferences',1).allowProposals,'Aprobación deshabilitada.');
 step(s,r,'Ejecutando','Autorización humana recibida.');
 let details;
 if(a.kind.includes('actividad')){
 const {target,original,originalSubtasks,...form}=value;const old=a.value.target;
 ensure(!old||isDeepStrictEqual(s.get('activities',old),a.value.original),'La actividad cambió desde la propuesta.');
 if(old){const current=s.all('subtasks').filter(x=>x.activity===old).map(({title,done})=>({title,done}));ensure(JSON.stringify(current)===JSON.stringify(a.value.originalSubtasks||a.value.subtasks),'Las subtareas cambiaron desde la propuesta.');}
 const data=activitySchema.parse(form);ensure(data.due>=today(),'La fecha ya pasó.');
 details=trace(s,r,old?'actualizar_actividad':'crear_actividad',{id},()=>result('Actividad guardada.',{id:saveActivity(s,data,old)})).datos;
 }else if(a.kind==='Agregar al calendario'){
 const v=calendarItem.parse(value);ensure(v.end>v.start,'La hora de fin debe ser posterior al inicio.');
 const minutes=minute(v.end)-minute(v.start);
 const issues=calendarConflicts(s,{...v,minutes});ensure(!issues.length,'Conflicto al aprobar: '+issues.join(', '));
 details=trace(s,r,'crear_evento',{id},()=>result('Guardado en el calendario.',s.add('events',{title:v.title,category:v.category,date:v.date,start:v.start,minutes}))).datos;
 }else if(a.kind==='Plan de estudio'){
 const slots=z.array(slotSchema).min(1).max(60).parse(value.slots);
 ensure(slots.length===a.value.slots.length,'Mantén el número de bloques de la propuesta.');
 const prior=[],ignore=a.value.slots.filter(x=>x.replace).map(x=>x.replace);
 for(const [i,x] of slots.entries()){
 const original=a.value.slots[i];ensure(x.replace===original.replace&&x.activity===original.activity,'La actividad de origen cambió.');
 ensure(!original.replace||JSON.stringify(s.get('sessions',original.replace))===JSON.stringify(original.original),'La sesión original cambió.');
 const activity=s.get('activities',x.activity);ensure(activity&&!activity.done&&x.date<=activity.due,'Actividad finalizada, eliminada o fuera de plazo.');
 const c=conflicts(s,x,ignore,prior);ensure(!c.length,'Conflicto al aprobar: '+c.join(', '));prior.push(x);
 }
 details=trace(s,r,'reprogramar_actividad',{id},()=>result('Sesiones guardadas.',slots.map(({replace,original,...x})=>{if(replace){s.set('sessions',replace,x);return replace;}return s.add('sessions',x);}))).datos;
 }else{const v=z.strictObject({title:text,date}).parse(value);ensure(v.date>=today(),'La fecha ya pasó.');details=trace(s,r,'crear_recordatorio',{id},()=>result('Aviso programado.',s.add('notifications',{...v,at:timestamp()}))).datos;}
 s.set('approvals',id,{...a,value,state:'Aprobada'});step(s,r,'Completado','Cambios guardados en SQLite.');s.add('notifications',{title:a.kind+' · aprobada',at:timestamp()});log(s,'Aprobación humana', {kind:a.kind,registros:details},r);
 });}

