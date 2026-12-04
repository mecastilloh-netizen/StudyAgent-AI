import { readFileSync } from 'node:fs';
import { norm,today,offset } from '../backend/store.js';
export const system=readFileSync(new URL('./system.txt',import.meta.url),'utf8');
export function extractDate(input){
 const t=norm(input); const iso=t.match(/\b\d{4}-\d\d-\d\d\b/g);if(iso)return iso.at(-1);
 const numeric=t.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
 if(numeric)return numeric[3]+'-'+numeric[2].padStart(2,'0')+'-'+numeric[1].padStart(2,'0');
 if(t.includes('pasado manana'))return offset(today(),2);
 if(t.includes('manana'))return offset(today(),1);
 if(/\bhoy\b/.test(t))return today();
 const days=['domingo','lunes','martes','miercoles','jueves','viernes','sabado'];
 const i=days.findIndex(d=>t.includes(d));
 if(i>=0)return offset(today(),(i-new Date(today()+'T12:00Z').getUTCDay()+7)%7||7);
}
export function simulated(input,subjects,activities=[]){
 const t=norm(input), due=extractDate(input);
 const m=t.match(/(\d+(?:[.,]\d+)?|una?|dos|tres)\s*(horas?|h\b|minutos?|min\b)/);
 const minutes=m?Math.round((Number(m[1].replace(',','.'))||({una:1,un:1,dos:2,tres:3}[m[1]]))* (/^h/.test(m[2])?60:1)):undefined;
 const subject=subjects.find(s=>t.includes(norm(s.name)))?.name;
 if(/recordatorio|recuerdame/.test(t))return due?['proponer_recordatorio',{title:input.split('\n')[0].slice(0,180),date:due}]:['solicitar_informacion',{question:'¿En qué fecha debe aparecer el recordatorio?'}];
 const status=t.match(/aprobacion\s*(?:numero|nro\.?|#)?\s*(\d+)/);
 if(status)return ['consultar_estado_aprobacion',{id:Number(status[1])}];
 if(/reorganiz|organiza|distribu|plan semanal|planifica mi semana/.test(t))return ['proponer_horario_estudio',{mode:'semana',avoid:/no podr|reorganiz/.test(t)?due:undefined}];
 if(/estudi|sesion|reserva|planifica/.test(t)){
 const activity=activities.find(a=>!a.done&&t.includes(norm(a.title)));
 return ['proponer_horario_estudio',{mode:'sesion',date:due,start:t.match(/\b(\d{2}:\d{2})\b/)?.[1],minutes,query:activity?.title||subject}];}
 if(/primero|priori|lista|pendientes|que tengo/.test(t)&&!/(tengo (tres|dos|\d) )/.test(t))return ['listar_actividades',{}];
 if(/tengo (tres|dos|\d) (examen|proyecto)/.test(t))return ['solicitar_informacion',{question:'¿Cuáles son el título, la materia y la fecha de la primera entrega?'}];
 const type=['Proyecto','Examen','Exposición','Investigación','Personal','Tarea'].find(x=>t.includes(norm(x)));
 const quoted=input.match(/[«“"]([^»”"]+)[»”"]/);
 if(type||quoted){const title=quoted?.[1]||input.split(/[.,\n]| para | con fecha | el próximo | mañana/i)[0].replace(/^.*?(proyecto|examen|exposición|investigación|tarea|actividad personal)/i,'$1').trim();
 return ['proponer_actividad',{title,subject,due,minutes,type:type||'Tarea'}];}
 return ['solicitar_informacion',{question:'¿Quieres registrar una entrega, consultar tus prioridades o planificar una sesión?'}];
}
export async function selectTool(p,messages,tools,signal){
 const local=p.provider==='ollama';
 const url=(local?(process.env.OLLAMA_URL||'http://127.0.0.1:11434'):(process.env.COMPATIBLE_URL||'http://127.0.0.1:1234/v1')).replace(/\/$/,'')+(local?'/api/chat':'/chat/completions');
 const headers={'Content-Type':'application/json'};
 if(!local&&process.env.COMPATIBLE_API_KEY)headers.Authorization='Bearer '+process.env.COMPATIBLE_API_KEY;
 const body={model:p.model,messages,tools,stream:false,...(local?{think:false,options:{temperature:0,num_ctx:8192,num_predict:450}}:{tool_choice:'required',temperature:0})};
 const request={method:'POST',headers,body:JSON.stringify(body),signal};
 let r=await fetch(url,request);
 if([502,503,504].includes(r.status)&&!signal.aborted)r=await fetch(url,request);
 if(!r.ok)throw new Error('El proveedor devolvió HTTP '+r.status+'. Revisa modelo y configuración.');
 const data=await r.json(),message=local?data.message:data.choices?.[0]?.message;
 const call=message?.tool_calls?.[0];
 if(!call&&messages.at(-1)?.role==='tool')return {name:'registrar_resultado',args:{}};
 if(!call)throw new Error('El modelo no seleccionó una herramienta verificable.');
 const args=typeof call.function.arguments==='string'?JSON.parse(call.function.arguments):call.function.arguments;
 return {name:call.function.name,args,id:call.id||'call_'+messages.length,assistant:{role:'assistant',content:'',tool_calls:[call]}};
}
