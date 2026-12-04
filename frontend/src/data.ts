export type Space='personal'|'demo';
export type Sub={title:string;done:boolean;activity?:number};
export type Activity={id:number;title:string;type:string;subject:number|null;due:string;minutes:number;priority:string;done:boolean;key?:string;subtasks?:Sub[]};
export type Subject={id:number;name:string;teacher:string;color:string;classes:{weekday:number;start:string;end:string}[]};
export type Slot={id?:number;title:string;activity:number;date:string;start:string;minutes:number;replace?:number};
export type Pref={id?:number;provider:string;model:string;theme:string;start:string;end:string;maxMinutes:number;allowProposals:boolean;days:number[]};
export type Run={id:number;input:string;goal:string;state:string;summary:string;model:string;provider:string;at:string;states:{state:string;at:string}[]};
export type Call={run:number;id:number;name:string;ok:boolean;args:unknown;result?:{resumen:string;datos:unknown};error?:string;ms:number};
export type Proposal={id:number;run:number;kind:string;value:Record<string,any>;reason:string;source:string;state:string};
export type State={subjects:Subject[];activities:Activity[];subtasks:Sub[];events:(Omit<Slot,'activity'> & {category?:'Clase'|'Evento'})[];sessions:Slot[];preferences:Pref[];runs:Run[];calls:Call[];approvals:Proposal[];audit:{run:number;id:number;action:string;detail:unknown;at:string}[];messages:{run:number;role:string;content:string;id:number}[];notifications:{title:string;date?:string;id:number}[]};
export let session:{token:string;today:string;ollamaModel:string;compatibleModel:string};
export async function init(){session=await(await fetch('/api/session')).json();}
export async function api(space:Space,path:string,method='GET',body?:unknown){const r=await fetch('/api/'+space+'/'+path,{method,headers:{'Content-Type':'application/json','X-Study-Token':session.token},...(body?{body:JSON.stringify(body)}:{})});const data=await r.json();if(!r.ok)throw new Error(data.error||'Ocurrió un error.');return data;}
export const shift=(day:string,n:number)=>new Date(Date.parse(day+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
export const dayText=(day:string,opts:Intl.DateTimeFormatOptions={day:'numeric',month:'short'})=>new Date(day+'T12:00:00Z').toLocaleDateString('es-NI',{timeZone:'America/Managua',...opts});
export const days=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
export const types=['Tarea','Proyecto','Examen','Exposición','Investigación','Personal'];
export const hours=(min:number)=>Number((min/60).toFixed(1)).toLocaleString('es-NI');
export const cleanActivity=(a:Activity,subs:Sub[])=>({title:a.title,type:a.type,subject:a.subject,due:a.due,minutes:a.minutes,priority:a.priority,done:a.done,subtasks:subs.filter(x=>x.activity===a.id).map(({title,done})=>({title,done}))});
export const scenarioTitles=['Registrar un proyecto','Completar información','Resolver un conflicto','Detectar un duplicado','Rechazar un plan','Gestionar un fallo'];
export const scenarios=(d:string)=>['Tengo un proyecto «Motor de búsqueda» de Programación para el '+shift(d,5)+' de 120 minutos.','Tengo que entregar un proyecto de programación','Planifica 60 minutos de estudio para Matemáticas el '+shift(d,1)+' a las 15:00.','Tengo un proyecto «Prototipo de interfaz» de Diseño digital para el '+shift(d,2)+' de 150 minutos.','Reorganiza mi horario porque mañana no podré estudiar.','Tengo un proyecto «Laboratorio de redes» de Programación para el '+shift(d,4)+' de 90 minutos.'];

