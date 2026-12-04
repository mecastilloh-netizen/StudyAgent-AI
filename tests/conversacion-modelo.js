import assert from 'node:assert/strict';
import {harness} from './harness.js';

// Prueba de aceptación con inferencia real sobre una base ficticia y aislada.
const h=await harness();
try{
  const {id,...preferences}=(await h.state()).preferences[0];
  await h.api('preferences','PUT',{...preferences,provider:'ollama'});
  const before=await h.state();
  const prompts=['Como me puedes ayudar\\\n','Tengo solo media hora hoy. De mis pendientes, ¿por cuál empezarías y por qué?','¿Cómo usarías esos 30 minutos para avanzar en esa actividad?'];
  for(const [index,input] of prompts.entries()){
    const run=await h.ask(input);
    const state=await h.state();
    const calls=state.calls.filter(c=>c.run===run.id).map(c=>c.name);
    console.log({input,state:run.state,summary:run.summary,calls});
    assert.equal(run.state,'Completado');
    assert.ok(run.summary.length>55);
    assert.doesNotMatch(run.summary,/<think>|¿Quieres registrar una entrega, consultar tus prioridades/i);
    assert.equal(state.approvals.length,before.approvals.length);
    assert.deepEqual(state.sessions,before.sessions);
    if(index===1){
      assert.ok(calls.includes('listar_actividades'));
      assert.ok(before.activities.some(a=>!a.done&&run.summary.toLowerCase().includes(a.title.toLowerCase())));
    }
  }
}finally{await h.close();}
