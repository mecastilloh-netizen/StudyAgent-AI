import {norm, today, offset, clock} from '../backend/store.js';

const weekdays = ['domingo','lunes','martes','miercoles','jueves','viernes','sabado'];
const dayPattern = /(?:\b(?:para\s+)?(?:(?:el|este|el pr[oó]ximo|pr[oó]ximo)\s+)?(?:pasado ma[ñn]ana|ma[ñn]ana|hoy|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|\d{4}-\d\d-\d\d|\d{1,2}\/\d{1,2}\/\d{4}))\b/iu;

export function extractDate(input, base=today()){
  const value=norm(input).replace(/\b(?:de|por) la manana\b/g,'');
  const iso=value.match(/\b\d{4}-\d\d-\d\d\b/g);
  if(iso)return iso.at(-1);
  const numeric=value.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  if(numeric)return numeric[3]+'-'+numeric[2].padStart(2,'0')+'-'+numeric[1].padStart(2,'0');
  if(/\bpasado manana\b/.test(value))return offset(base,2);
  if(/\bmanana\b/.test(value))return offset(base,1);
  if(/\bhoy\b/.test(value))return base;
  if(/\bayer\b/.test(value))return offset(base,-1);
  const day=value.match(/\b(domingo|lunes|martes|miercoles|jueves|viernes|sabado)\b/);
  if(day){
    const delta=(weekdays.indexOf(day[0])-new Date(base+'T12:00Z').getUTCDay()+7)%7;
    return offset(base,delta||(/\bproximo\b/.test(value)?7:0));
  }
}

const hourPart=String.raw`(\d{1,2})(?::(\d{2}))?\s*([ap]\.?\s*m\.?)?`;
const range=new RegExp(String.raw`\b(?:(?:desde|de|entre)\s+)?(?:las?\s+)?`+hourPart+String.raw`\s*(?:hasta|a|y|[-–])\s*(?:las?\s+)?`+hourPart+String.raw`(?![\d:])`,'iu');

const singleHour=new RegExp('(?:\\b(empieza|inicia|termina|acaba|hasta|desde)(?:\\s+a)?\\s+|\\ba\\s+)(?:las?\\s+)?'+hourPart,'iu');
const briefHour=new RegExp('^(?:las?\\s+)?'+hourPart+'[.!]?$', 'iu');

function readHour(hour,minute,period){
  const h=Number(hour),m=Number(minute||0);
  if(m>59||h>23||(period&&(h<1||h>12)))return;
  return (period?h%12+(period.toLowerCase().startsWith('p')?12:0):h)*60+m;
}
function readRange(match){
  if(!match)return {};
  let [,h1,m1,p1,h2,m2,p2]=match;
  // Infer a shared meridiem only when the resulting same-day interval is ordered.
  if(!p1&&p2&&+h1<=12)p1=(+h1%12)<(+h2%12)||(+h1===+h2&&+m1<+m2)?p2:undefined;
  if(p1&&!p2&&+h2<=12)p2=(+h2%12)>=(+h1%12)?p1:(/^a/i.test(p1)?'pm':undefined);
  if(!p1&&!p2&&!m1&&!m2&&+h1<=12&&+h2<=12)return {};
  const start=readHour(h1,m1,p1),end=readHour(h2,m2,p2);
  if(start===undefined||end===undefined)return {};
  return {start:clock(start),end:clock(end)};
}

const addVerb=/\b(?:agreg(?:a|ar|ues)|a[nñ]ad(?:e|ir|as)|agend(?:a|ar|es)|anot(?:a|ar|es)|registr(?:a|ar|es)|pon(?:er|gas)?|program(?:a|ar|es))\b/iu;
const classWord=/\bclases?\b/;
const newItem=/\b(?:calendario|agenda|clase|evento|reunion|tutoria|cita|taller)\b/;
const otherItem=/\b(?:entrega|tarea|recordatorio|sesion de estudio)\b/;
const eventWord=/\b(?:evento|reunion|tutoria|cita|taller)\b/;
const recurrence=/\b(?:todos los|cada|semanalmente|todas las semanas)\b/;

function parseItem(input, previous, opening, subjects){
  const date=extractDate(input);
  let detail=opening?input.slice(opening.index+opening[0].length):input;
  detail=detail.replace(/\b(?:de|por) la (mañana|tarde|noche)\b/giu,(_,part)=>norm(part)==='manana'?'am':'pm');
  detail=detail.replace(/\b(?:en|al?)\s+(?:(?:mi|el|la)\s+)?(?:calendario|agenda)\b/igu,'')
    .replace(dayPattern,' ').trim();
  const times=detail.match(range);
  const single=times?null:detail.match(singleHour);
  const brief=previous&&!single&&!times?detail.match(briefHour):null;
  if(times||single||brief)detail=detail.replace((times||single||brief)[0],' ');
  detail=detail.replace(/^[\s,:;¿¡]+|[\s,.?!;]+$/gu,'')
    .replace(/^(?:(?:una?|la|el|mi)\s+)?(?:clase|evento)(?:\s+de)?\s*/iu,'').trim();
  const course=subjects.some(subject=>norm(subject.name)===norm(detail))||/\s[IVX]+$/.test(detail)||/^(?:calculo|algebra|fisica|quimica|matematicas|biologia|programacion)\b/.test(norm(detail));
  const isClass=classWord.test(norm(input))||(!eventWord.test(norm(input))&&course);
  const args={category:previous?.category||(isClass?'Clase':'Evento'),...previous};
  if(detail&&(opening||!previous?.title))args.title=detail.replace(/^se llama\s+/iu,'').trim();
  if(date)args.date=date;
  if(single||brief){
    const [,verb,h,m,period]=single||[brief[0],previous.start?'termina':'empieza',...brief.slice(1)];
    const value=readHour(h,m,period);
    const end=/^(?:termina|acaba|hasta)$/i.test(verb||'')||(!verb&&previous?.start&&!previous?.end);
    if(value!==undefined&&(period||m||+h>12))args[end?'end':'start']=clock(value);
  }
  if(times){delete args.start;delete args.end;Object.assign(args,readRange(times));}
  return args;
}

// Resolve explicit requests locally so relative dates and calendar receipts are identical across providers.
export function calendarRequest(input, previous, lastQuery, subjects=[]){
  const value=norm(input);
  const date=extractDate(input);
  const opening=[...input.matchAll(new RegExp(addVerb,'giu'))].find(m=>!(norm(m[0])==='agenda'&&/\b(?:mi|la|tu|su|una)\s+$/iu.test(input.slice(0,m.index))));
  if(/\b(?:no|cancelar|cancela|olvida)\b/.test(value)&&previous)return;
  const dayOnly=/^[¿?¡!.\s]*(?:y\s*)?[¿?¡!.\s]*$/u.test(value.replace(dayPattern,''));
  if(lastQuery==='clases'&&date&&dayOnly)return ['consultar_clases',{date}];
  const datedRange=date&&range.test(input.replace(dayPattern,''));
  if(opening&&(newItem.test(value)||datedRange)&&!otherItem.test(value)&&!/\b(?:no|como|si|por que)\b/.test(value.slice(0,opening.index))){
    if(recurrence.test(value))return ['solicitar_informacion',{question:'Para repetir una clase cada semana, añade su horario en Materias. ¿Quieres registrar una sola fecha en el calendario?'}];
    return ['proponer_evento',parseItem(input,null,opening,subjects)];
  }
  if(classWord.test(value)&&/\b(?:(?:que|cuales)(?: son)?(?: (?:las|mis))? clases|(?:tengo|hay|muestra(?:me)?|ver|consulta(?:r)?)(?: (?:las|mis))? clases|horario de clases|a que hora (?:es|tengo) (?:la )?clase)\b/.test(value)&&!opening&&!recurrence.test(value)&&!/\b(?:semana|mes|agregar|registrar|explica|estudiar)\b/.test(value)){
    return ['consultar_clases',{date:date||today()}];
  }
  if(/\b(?:tareas?|entregas?|entregar|actividades?|vence[nr]?)\b/.test(value)&&
    /\b(?:mas (?:antes|pronto|cerca|cercana)|(?:vence|entreg[ao]r?) primero|(?:proxim[oa]|siguiente) (?:tarea|entrega|vencimiento)|(?:tarea|entrega) (?:mas proxima|siguiente)|(?:tengo que |debo )?entregar (?:antes|primero)|antes de que|vence antes|vence mas temprano)\b/.test(value)&&!opening){
    return ['consultar_proxima_entrega',{}];
  }
  if(previous&&!opening&&!/[¿?]/u.test(input)&&!/\b(?:quiero|organiza|prioridad|ayuda|tarea|entrega|pendientes|recordatorio|estudiar)\b/.test(value)){
    return ['proponer_evento',parseItem(input,previous,null,subjects)];
  }
}
