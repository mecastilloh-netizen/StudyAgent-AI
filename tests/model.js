import assert from 'node:assert/strict';
import {harness,evidence} from './harness.js';
import {today,offset} from '../backend/store.js';
const h=await harness();const results=[];
try{
 const p=(await h.state()).preferences[0];delete p.id;p.provider='ollama';await h.api('preferences','PUT',p);
 for(const input of ['Consulta mis actividades pendientes y dime cuál tiene mayor prioridad.','Registra el proyecto «Diseño de compilador» de Programación para el '+offset(today(),5)+', duración 90 minutos.']){
 const start=performance.now();const r=await h.ask(input);const s=await h.state();results.push({input,model:r.model,state:r.state,summary:r.summary,ms:Math.round(performance.now()-start),tools:s.calls.filter(x=>x.run===r.id).map(x=>x.name),proposal:s.approvals.find(x=>x.run===r.id)?.value});console.log(results.at(-1));
 }
 evidence('ollama',results);
 assert.equal(results[0].state,'Completado');assert.equal(results[1].state,'Esperando aprobación');
 assert.equal(results[1].proposal.minutes,90);assert.equal(results[1].proposal.due,offset(today(),5));assert.equal(results[1].proposal.subject,1);
}finally{await h.close();}

