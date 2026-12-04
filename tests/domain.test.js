import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {store,today,offset,activitySchema,saveActivity,resetDemo} from '../backend/store.js';
import {priority,conflicts,available,plan} from '../agent/planner.js';
import {extractDate} from '../agent/providers.js';
function fixture(){return store(mkdtempSync(join(tmpdir(),'study-unit-')),'demo');}
test('Prioridad por vencimiento y esfuerzo',()=>{assert.equal(priority(offset(today(),2),30),'Alta');assert.equal(priority(offset(today(),5),180),'Alta');assert.equal(priority(offset(today(),9),30),'Baja');});
test('Fechas relativas y validación de fecha imposible',()=>{assert.equal(extractDate('mañana'),offset(today(),1));assert.equal(activitySchema.shape.due.safeParse('2026-02-30').success,false);});
test('Se consideran evento, límite diario y disponibilidad',()=>{const s=fixture(),d=offset(today(),1);try{assert.ok(conflicts(s,{date:d,start:'15:30',minutes:30}).includes('Taller de laboratorio'));assert.ok(conflicts(s,{date:d,start:'07:00',minutes:30}).length);assert.ok(!available(s,{from:d,until:d,minutes:181}).length);}finally{s.db.close();}});
test('Plan sin solapamientos ni exceso de plazo',()=>{const s=fixture();try{const {slots}=plan(s);assert.ok(slots.length);const seen=[];for(const x of slots){assert.deepEqual(conflicts(s,x,[],seen),[]);assert.ok(x.date<=s.get('activities',x.activity).due);seen.push(x);}}finally{s.db.close();}});
test('Restauración aislada y duplicado normalizado',()=>{const s=fixture();try{const {id,key,...a}=s.get('activities',1);assert.throws(()=>saveActivity(s,{...a,title:' '+a.title.toUpperCase()+' '}),/existe/);const personal=store(mkdtempSync(join(tmpdir(),'study-unit-')),'personal');try{assert.throws(()=>resetDemo(personal),/demostración/);}finally{personal.db.close();}}finally{s.db.close();}});
