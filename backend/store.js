import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';

export const tables = 'profiles subjects activities subtasks events sessions conversations messages runs calls approvals preferences notifications audit'.split(' ');
export const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
export const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Managua'}).format(new Date());
export const offset = (d,n) => new Date(Date.parse(d+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
export const minute = t => Number(t.slice(0,2))*60+Number(t.slice(3));
export const clock = n => String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
export const timestamp = () => new Date().toISOString();
export const date = z.iso.date();
export const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const label=z.string().trim().min(1).max(180);
const duration=z.number().int().min(1).max(6000);
export const types=['Tarea','Proyecto','Examen','Exposición','Investigación','Personal'];
export const priorities=['Alta','Media','Baja'];
export const activitySchema=z.strictObject({title:label,type:z.enum(types),subject:z.number().int().positive().nullable(),due:date,minutes:duration,priority:z.enum(priorities),done:z.boolean().default(false),subtasks:z.array(z.strictObject({title:label,done:z.boolean()})).max(50).default([])});
export const subjectSchema=z.strictObject({name:label,teacher:z.string().max(100),color:z.string().regex(/^#[a-f\d]{6}$/i),classes:z.array(z.strictObject({weekday:z.number().int().min(0).max(6),start:time,end:time}).refine(c=>c.end>c.start,'La clase debe terminar después de comenzar.')).max(21)});
export const preferencesSchema=z.strictObject({provider:z.enum(['simulado','ollama','compatible']),model:label,theme:z.enum(['claro','oscuro']),start:time,end:time,maxMinutes:z.number().int().min(15).max(720),allowProposals:z.boolean(),days:z.array(z.number().int().min(0).max(6)).min(1).max(7)}).refine(p=>p.end>p.start,'Revisa el intervalo disponible.');
export function ensure(ok,msg){if(!ok) throw new Error(msg);}
export function store(dir,space){
 ensure(['demo','personal'].includes(space),'Espacio inválido.');
 mkdirSync(dir,{recursive:true});
 const db=new DatabaseSync(join(dir,space+'.sqlite'));
 db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000');
 db.exec(readFileSync(new URL('../database/001-inicial.sql',import.meta.url),'utf8'));
 const safe=t=>{ensure(tables.includes(t),'Entidad desconocida.');return t;};
 const unpack=r=>r&&{...JSON.parse(r.data),id:r.id};
 const s={space,db,all:t=>db.prepare('SELECT * FROM '+safe(t)+' ORDER BY id').all().map(unpack),
 get:(t,id)=>unpack(db.prepare('SELECT * FROM '+safe(t)+' WHERE id=?').get(id)),
 add:(t,obj)=>Number(db.prepare('INSERT INTO '+safe(t)+'(data) VALUES(?)').run(JSON.stringify(obj)).lastInsertRowid),
 set:(t,id,obj)=>{ensure(db.prepare('UPDATE '+safe(t)+' SET data=? WHERE id=?').run(JSON.stringify(obj),id).changes,'Registro inexistente.');},
 del:(t,id)=>db.prepare('DELETE FROM '+safe(t)+' WHERE id=?').run(id),
 tx:fn=>{db.exec('BEGIN IMMEDIATE');try{const value=fn();db.exec('COMMIT');return value;}catch(e){db.exec('ROLLBACK');throw e;}}};
 if(!s.all('profiles').length)s.tx(()=>seed(s));
 return s;
}
export function log(s,action,detail,run=null){s.add('audit',{at:timestamp(),action,detail,run});}
export function saveActivity(s,value,id){
 const {subtasks,...a}=activitySchema.parse(value);
 ensure(!a.subject||s.get('subjects',a.subject),'La materia ya no existe.');
 const key=norm(a.title);
 ensure(!s.all('activities').some(b=>b.id!==id&&b.key===key&&b.subject===a.subject&&b.due===a.due),'Ya existe una actividad con ese título, materia y fecha.');
 if(id)s.set('activities',id,{...a,key});else id=s.add('activities',{...a,key});
 for(const sub of s.all('subtasks').filter(b=>b.activity===id))s.del('subtasks',sub.id);
 for(const sub of subtasks)s.add('subtasks',{...sub,activity:id});
 return id;
}
export function seed(s){
 s.add('profiles',{name:s.space==='demo'?'Perfil de demostración':'Mi espacio',fictional:s.space==='demo'});
 s.add('preferences',{provider:s.space==='demo'?'simulado':'ollama',model:process.env.OLLAMA_MODEL||'qwen3.5:4b',theme:'claro',start:'08:00',end:'20:00',days:[0,1,2,3,4,5,6],maxMinutes:180,allowProposals:true});
 s.add('conversations',{name:'Cuaderno del agente'});
 if(s.space!=='demo')return;
 for(const [i,name] of ['Programación','Matemáticas','Diseño digital','Comunicación'].entries())s.add('subjects',{name,teacher:'Docente de ejemplo '+(i+1),color:['#427866','#aa7246','#72649e','#4980a0'][i],classes:[{weekday:i+1,start:'10:00',end:'11:00'}]});
 const rows=[['Prototipo de interfaz',3,2,'Proyecto',120],['Examen de álgebra',2,3,'Examen',120],['Bitácora de algoritmos',1,4,'Tarea',60],['Presentación de resultados',4,6,'Exposición',90],['Análisis de referencias',3,8,'Investigación',60],['Ejercicios de matrices',2,0,'Tarea',45],['Lectura de contexto',4,0,'Tarea',30]];
 rows.forEach(([title,subject,days,type,minutes],i)=>saveActivity(s,{title,subject,due:offset(today(),days),type,minutes,done:i>4,priority:i<2?'Alta':i<5?'Media':'Baja',subtasks:[]}));
 s.add('events',{title:'Taller de laboratorio',date:offset(today(),1),start:'15:00',minutes:90});
 s.add('sessions',{title:'Preparar examen de álgebra',activity:2,date:offset(today(),1),start:'12:00',minutes:45});
 s.add('notifications',{title:'Datos ficticios cargados',at:timestamp()});
}
export function resetDemo(s){ensure(s.space==='demo','Solo se puede restaurar la demostración.');s.tx(()=>{for(const t of tables)s.db.exec('DELETE FROM '+t);seed(s);});}
export function snapshot(s){return Object.fromEntries(tables.map(t=>[t,s.all(t)]));}

