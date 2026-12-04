import { today,offset,minute,clock } from '../backend/store.js';
export function priority(due,minutes){
 const days=(Date.parse(due)-Date.parse(today()))/86400000;
 return days<=2||(days<=5&&minutes>=120)?'Alta':days<=7?'Media':'Baja';
}
export function ranked(s){return s.all('activities').filter(a=>!a.done).sort((a,b)=>({Alta:0,Media:1,Baja:2}[a.priority]-{Alta:0,Media:1,Baja:2}[b.priority])||a.due.localeCompare(b.due)||b.minutes-a.minutes);}
function weeklyClasses(s,date){
 const day=new Date(date+'T12:00Z').getUTCDay();
 return s.all('subjects').flatMap(x=>x.classes.filter(c=>c.weekday===day).map(c=>({title:x.name,start:c.start,minutes:minute(c.end)-minute(c.start)})));
}
export function classesOn(s,date){
 return [...weeklyClasses(s,date),...s.all('events').filter(x=>x.category==='Clase'&&x.date===date)].sort((a,b)=>a.start.localeCompare(b.start));
}
export function occupied(s,date,ignore=[],extra=[]){
 return [...weeklyClasses(s,date),...s.all('events').filter(x=>x.date===date),...s.all('sessions').filter(x=>x.date===date&&!ignore.includes(x.id)),...extra.filter(x=>x.date===date)];
}
export function calendarConflicts(s,slot,ignore=[],extra=[]){
 const from=minute(slot.start), end=from+slot.minutes;
 const reasons=occupied(s,slot.date,ignore,extra).filter(x=>minute(x.start)<end&&minute(x.start)+x.minutes>from).map(x=>x.title);

 const now=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Managua',hour:'2-digit',minute:'2-digit'}).format(new Date());
 if(slot.date<today()||(slot.date===today()&&slot.start<=now))reasons.push('Horario transcurrido');
 return reasons;
}
export function conflicts(s,slot,ignore=[],extra=[]){
 const reasons=calendarConflicts(s,slot,ignore,extra);
 const p=s.get('preferences',1),from=minute(slot.start),end=from+slot.minutes;
 const sessions=[...s.all('sessions').filter(x=>!ignore.includes(x.id)),...extra].filter(x=>x.date===slot.date);
 if(!p.days.includes(new Date(slot.date+'T12:00Z').getUTCDay())||from<minute(p.start)||end>minute(p.end)) reasons.push('Fuera de disponibilidad');
 if(sessions.reduce((n,x)=>n+x.minutes,slot.minutes)>p.maxMinutes) reasons.push('Máximo diario');
 return reasons;
}
export function available(s,{from=today(),until=offset(today(),6),minutes=60},ignore=[],extra=[]){
 const p=s.get('preferences',1), slots=[];
 for(let day=from,i=0;day<=until&&i<31;day=offset(day,1),i++){
 for(let at=minute(p.start);at+minutes<=minute(p.end);at+=15){
 const slot={date:day,start:clock(at),minutes};
 if(!conflicts(s,slot,ignore,extra).length){slots.push(slot);break;}
 }}
 return slots;
}
export function plan(s,avoid){
 const pending=ranked(s), sessions=s.all('sessions'), moved=sessions.filter(x=>x.date===avoid), ignore=moved.map(x=>x.id), slots=[],unplaced=[];
 const active=sessions.filter(x=>!ignore.includes(x.id)&&x.date>=today());
 function place(a,mins,old){
 let left=mins;
 while(left>0&&slots.length<60){
 const part=old?left:Math.min(60,left,s.get('preferences',1).maxMinutes);
 const candidate=available(s,{minutes:part,until:a.due<offset(today(),6)?a.due:offset(today(),6)},ignore,slots).find(x=>x.date!==avoid);
 if(!candidate)break;
 slots.push({...candidate,title:old?.title||a.title,activity:a.id,...(old?{replace:old.id,original:old}:{})});
 left-=part;
 }
 if(left)unplaced.push({title:a.title,minutes:left});
 }
 for(const old of moved){const a=pending.find(x=>x.id===old.activity);if(a)place(a,old.minutes,old);}
 for(const a of pending){
 const reserved=[...active,...slots,...moved.filter(m=>!slots.some(x=>x.replace===m.id))].filter(x=>x.activity===a.id).reduce((n,x)=>n+x.minutes,0);
 place(a,Math.max(0,a.minutes-reserved));
 }
 return {slots,unplaced};
}
