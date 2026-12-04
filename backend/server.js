import express from 'express';
import {randomBytes} from 'node:crypto';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {z} from 'zod';
import {store,resetDemo,snapshot,subjectSchema,preferencesSchema,activitySchema,saveActivity,log,ensure,today,offset,date,time} from './store.js';
import {runAgent,decide} from '../agent/engine.js';
import {available,conflicts} from '../agent/planner.js';
export const root=fileURLToPath(new URL('../',import.meta.url));
export function service(dir=process.env.STUDY_DATA||join(root,'database','local')){
 const spaces={demo:store(dir,'demo'),personal:store(dir,'personal')};
 const app=express(),token=randomBytes(32).toString('hex'),busy=new Set();
 app.disable('x-powered-by');
 app.use((req,res,next)=>{
 const host=req.hostname;if(!['127.0.0.1','localhost','[::1]'].includes(host))return res.sendStatus(403);
 if(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)return res.sendStatus(403);
 if(req.method!=='GET'&&req.headers['x-study-token']!==token)return res.status(403).json({error:'Se necesita una sesión local válida.'});
 res.set('X-Content-Type-Options','nosniff').set('Referrer-Policy','no-referrer').set('X-Frame-Options','DENY');next();});
 app.use(express.json({limit:'100kb'}));
 app.get('/api/session',(_,res)=>res.set('Cache-Control','no-store').json({token,today:today(),compatibleModel:process.env.COMPATIBLE_MODEL||'modelo-local',ollamaModel:process.env.OLLAMA_MODEL||'qwen3.5:4b'}));
 app.use('/api/:space',(req,res,next)=>{if(!Object.hasOwn(spaces,req.params.space))return res.sendStatus(404);req.store=spaces[req.params.space];res.set('Cache-Control','no-store');
 if(req.method!=='GET'&&busy.has(req.store.space))return res.status(409).json({error:'El agente está procesando otra solicitud.'});next();});
 app.get('/api/:space/state',(req,res)=>res.json(snapshot(req.store)));
 app.get('/api/:space/available',(req,res)=>{const from=date.parse(req.query.date||today());res.json(available(req.store,{from,until:from,minutes:30}));});
 app.post('/api/:space/reset',(req,res)=>{resetDemo(req.store);res.json({ok:true});});
 app.post('/api/:space/agent',async(req,res)=>{
 const body=z.strictObject({input:z.string().trim().min(1).max(2000),fault:z.boolean().optional(),simulation:z.boolean().optional()}).parse(req.body);
 ensure(!body.fault||req.store.space==='demo','El fallo de prueba requiere datos ficticios.');
 busy.add(req.store.space);try{res.json(await runAgent(req.store,body.input,{fault:body.fault,provider:body.simulation?'simulado':undefined}));}finally{busy.delete(req.store.space);}
 });
 app.post('/api/:space/approvals/:id',(req,res)=>{const {decision,value}=z.strictObject({decision:z.enum(['aprobar','rechazar']),value:z.record(z.string(),z.unknown()).optional()}).parse(req.body);try{decide(req.store,Number(req.params.id),decision,value);}catch(e){log(req.store,'Error al resolver propuesta',e.message,req.store.get('approvals',Number(req.params.id))?.run);throw e;}res.json({ok:true});});
 app.put('/api/:space/preferences',(req,res)=>{const p=preferencesSchema.parse(req.body);req.store.set('preferences',1,p);res.json({ok:true});});
 app.post('/api/:space/:entity',(req,res)=>{const {entity}=req.params,s=req.store;
 ensure(['subjects','activities','sessions'].includes(entity),'Operación no autorizada.');
 const {id,...body}=req.body;if(id!==undefined)z.number().int().positive().parse(id);
 const saved=s.tx(()=>{let ref=id;
 if(entity==='activities')ref=saveActivity(s,body,id);
 else if(entity==='subjects'){const v=subjectSchema.parse(body);ensure(!s.all('subjects').some(x=>x.id!==id&&x.name.toLowerCase()===v.name.toLowerCase()),'Ya existe la materia.');if(id)s.set(entity,id,v);else ref=s.add(entity,v);}
 else{ensure(id,'Selecciona una sesión existente.');const old=s.get(entity,id);ensure(old,'Sesión inexistente.');const v={...old,...z.strictObject({date,start:time}).parse(body)};const issues=conflicts(s,v,[id]);ensure(!issues.length,'Conflicto: '+issues.join(', '));ensure(v.date<=s.get('activities',v.activity).due,'La sesión supera el vencimiento.');s.set(entity,id,v);}
 log(s,'Edición manual',{entity,id:ref});return ref;});res.json({id:saved});});
 app.delete('/api/:space/:entity/:id',(req,res)=>{const {entity}=req.params,id=Number(req.params.id),s=req.store;
 ensure(['activities','subjects','sessions'].includes(entity)&&s.get(entity,id),'Registro inexistente.');
 s.tx(()=>{if(entity==='subjects')ensure(!s.all('activities').some(x=>x.subject===id),'Reasigna las actividades antes de eliminar la materia.');
 if(entity==='activities')for(const t of ['subtasks','sessions'])for(const x of s.all(t).filter(x=>x.activity===id))s.del(t,x.id);
 s.del(entity,id);log(s,'Eliminación manual',{entity,id});});res.json({ok:true});});
 app.use('/api',(_,res)=>res.status(404).json({error:'Ruta desconocida.'}));
 app.use(express.static(join(root,'dist')));
 app.use((err,req,res,next)=>res.status(400).json({error:err instanceof z.ZodError?'Revisa los campos: '+err.issues.map(x=>x.path.join('.')||'formato').join(', '):err.message}));
 return {app,close:()=>Object.values(spaces).forEach(s=>s.db.close())};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const port=Number(process.env.PORT||4317);service().app.listen(port,'127.0.0.1',()=>console.log('StudyAgent AI disponible en http://127.0.0.1:'+port));}

