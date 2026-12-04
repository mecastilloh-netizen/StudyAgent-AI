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
function duration(input){
 const t=norm(input);
 const m=t.match(/(\d+(?:[.,]\d+)?|una?|dos|tres)\s*(horas?|h\b|minutos?|min\b)/);
 return m?Math.round((Number(m[1].replace(',','.'))||({una:1,un:1,dos:2,tres:3}[m[1]]))* (/^h/.test(m[2])?60:1)):undefined;
}

// Keep the student's original spelling when extracting the title across turns.
const deliveryOpening = /^(?:por favor[, ]+)?(?:(?:quiero|quisiera|necesito|me gustaría|voy a|puedes|podrías)\s+)?(?:registr(?:ar|a)|anot(?:ar|a)|agreg(?:ar|a)|añad(?:ir|e)|cre(?:ar|a)|tengo)\s+(?:(?:una|la|mi|otra|nueva)\s+)*(?:entrega|actividad|tarea)\b/iu;
const dateInTitle = /(?:^|\s+)(?:(?:para|vence|se entrega|con fecha(?: de entrega)?|fecha de entrega)\s*:?\s*)?(?:el\s+)?(?:pr[oó]ximo\s+)?(?:pasado ma[ñn]ana|ma[ñn]ana|hoy|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})\b/iu;

function deliveryTool(turns,subjects){
 const details=turns.map(turn=>turn.replace(deliveryOpening,'').trim());
 const raw=details.join('\n');
 const subject=subjects.find(s=>norm(raw).includes(norm(s.name)))?.name;
 const quoted=raw.match(/[«“"]([^»”"]+)[»”"]/);
 let title=quoted?.[1];
 if(!title){
   for(const detail of details){
     const candidate=detail.split(dateInTitle)[0].split(/[,;\n]|(?:^|\s+)(?:de\s+)?\d+\s*(?:minutos?|horas?)\b/iu)[0]
       .replace(/^\s*[:.\-]?\s*(?:(?:se llama|t[ií]tulo\s*:|llamada|titulada|sobre)\s*)?/iu,'')
       .replace(/[.?!]+$/u,'').trim();
     if(!candidate||/^(?:de|para|es(?: para| el)?|el|(?:la )?fecha(?: de entrega)?(?: es)?|por favor|s[ií]|ok|gracias)$/iu.test(candidate))continue;
     if(subject&&norm(candidate).replace(/^(?:(?:es )?(?:de|para) (?:la materia (?:de )?)?)/,'')===norm(subject))continue;
     if(/^(?:materia|asignatura|duraci[oó]n)\s*:/iu.test(candidate))continue;
     title=candidate;
     break;
   }
 }
 const type=['Proyecto','Examen','Exposición','Investigación','Personal','Tarea'].find(x=>norm(raw).includes(norm(x)));
 return ['proponer_actividad',{title,subject,due:extractDate(raw),minutes:duration(raw),type:type||'Tarea'}];
}

export function simulated(input,subjects,activities=[]){
 const turns=input.split('\n').map(line=>line.trim()).filter(Boolean);
 const latest=norm(turns.at(-1)||'').replace(/[¿?¡!.\\]+/g,'').trim();
 if(/^(hola(?:\b|$)|buen[oa]s? (?:dias|tardes|noches)|(?:en |con )?que (?:puedes hacer|me (?:puedes ayudar|ayudas))|como (?:me (?:puedes ayudar|ayudas)|funcionas)|ayuda$|no se por donde empezar)/.test(latest)){
   return ['orientar_estudiante',{}];
 }
 if(/^(?:y )?por que\b/.test(latest))return ['listar_actividades',{}];
 const opening=turns.findLastIndex(line=>deliveryOpening.test(line));
 if(opening>=0){
   const latest=turns.at(-1);
   const switchesTask=/^[¿¡]?(?:(?:quiero|necesito)\s+)?(?:organiza(?:r)?|reorganiza(?:r)?|planifica(?:r)?|lista(?:r|me)?|muestra(?:me)?|consulta(?:r)?|recuerdame|que (?:deberia|tengo))\b/.test(norm(latest));
   if(opening===turns.length-1||!switchesTask){
     return deliveryTool(turns.slice(opening),subjects);
   }
   input=latest;
 }
 const t=norm(input), due=extractDate(input), minutes=duration(input);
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
 return ['orientar_estudiante',{}];
}
export async function selectTool(p,messages,tools,signal){
 const local=p.provider==='ollama';
 const url=(local?(process.env.OLLAMA_URL||'http://127.0.0.1:11434'):(process.env.COMPATIBLE_URL||'http://127.0.0.1:1234/v1')).replace(/\/$/,'')+(local?'/api/chat':'/chat/completions');
 const headers={'Content-Type':'application/json'};
 if(!local&&process.env.COMPATIBLE_API_KEY)headers.Authorization='Bearer '+process.env.COMPATIBLE_API_KEY;
 const body={model:p.model,messages,tools,stream:false,...(local?{options:{temperature:0.25,num_ctx:8192,num_predict:1600}}:{tool_choice:'auto',temperature:0.25})};
 const request={method:'POST',headers,body:JSON.stringify(body),signal};
 let r;
 try{r=await fetch(url,request);}catch(error){
   if(local&&!signal.aborted)throw new Error('No pude conectar con Ollama. Abre Ollama en tu equipo y vuelve a enviar el mensaje.');
   throw error;
 }
 if([502,503,504].includes(r.status)&&!signal.aborted)r=await fetch(url,request);
 if(!r.ok)throw new Error('El proveedor devolvió HTTP '+r.status+'. Revisa modelo y configuración.');
 const data=await r.json(),message=local?data.message:data.choices?.[0]?.message;
 const call=message?.tool_calls?.[0];
 if(!call){
   // Some compatible endpoints embed private reasoning in content instead of a separate field.
   const reply=typeof message?.content==='string'?message.content.replace(/<think\b[^>]*>[\s\S]*?(?:<\/think>|$)/gi,'').trim():'';
   if(reply)return {reply};
   if(messages.at(-1)?.role==='tool')return {name:'registrar_resultado',args:{}};
   throw new Error('El modelo terminó sin una respuesta visible. Vuelve a intentarlo.');
 }
 const args=typeof call.function.arguments==='string'?JSON.parse(call.function.arguments):call.function.arguments;
 return {name:call.function.name,args,id:call.id||'call_'+messages.length,assistant:{role:'assistant',content:'',...(local&&message.thinking?{thinking:message.thinking}:{}),tool_calls:[call]}};
}
