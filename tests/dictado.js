import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {harness} from './harness.js';
import {openBrowser} from './chromium.js';

const wav=fileURLToPath(new URL('./fixtures/dictado-es.wav',import.meta.url));
const h=await harness();
const browser=await openBrowser(['--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+wav]);
try {
  const page=await browser.newPage({permissions:['microphone'],locale:'es-NI'});
  await page.addInitScript(()=>{
    window.audioTracks=[];
    const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    window.getTestStream=async options=>{
      const stream=await get(options);window.audioTracks.push(...stream.getTracks());return stream;
    };
    navigator.mediaDevices.getUserMedia=window.getTestStream;
  });
  const partials=new Set();
  await page.exposeFunction('recordWords',text=>partials.add(text));
  const button=name=>page.getByRole('button',{name,exact:true});
  await page.goto(h.url);await button('Agente').click();
  const editor=page.getByRole('textbox',{name:'Mensaje'});
  const mic=button('Dictar mensaje');
  const panel=page.getByRole('dialog',{name:'Dictado de voz'});
  const back=button('Volver al chat con el borrador');
  assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('es-0.42.tar.gz'))),false);
  await page.evaluate(()=>new MutationObserver(()=>{
    const words=document.querySelector('.voice-transcript');if(words)window.recordWords(words.textContent);
  }).observe(document.body,{subtree:true,childList:true,characterData:true}));
  await editor.fill('Nota:');await mic.click();await panel.waitFor();
  try {
    await page.waitForFunction(()=>document.querySelector('.voice-transcript')?.textContent.includes('mañana'),{},{timeout:90000});
  } catch(error) {
    console.error('Estado del dictado:',await panel.innerText());
    throw error;
  }
  const live=await panel.evaluate(element=>{
    const impact=element.querySelector('.voice-impact strong');
    return {
      text:element.querySelector('.voice-transcript').textContent,
      score:element.querySelector('.voice-score strong').textContent,
      last:impact.textContent,
      animation:getComputedStyle(impact).animationName,
    };
  });
  const words=live.text.replace(/^Nota:\s*/,'').trim().split(/\s+/);
  assert.equal(live.score,'×'+words.length);
  assert.equal(live.last,words.at(-1));
  assert.equal(live.animation,'combo-hit');
  await button('Detener dictado').click();await button('Modificar').click();
  const review=panel.getByRole('textbox',{name:'Tu mensaje'});
  const text=await review.inputValue();
  console.log('Transcripción reconocida:',text);
  assert.match(text,/^Nota: .*tarea.*matemáticas.*mañana/i);
  assert.equal((text.match(/matemáticas/gi)||[]).length,1);
  assert.equal(await page.evaluate(()=>window.audioTracks.every(t=>t.readyState==='ended')),true);
  assert.ok(partials.size>=3,'Debe haber varias revisiones del texto en vivo');
  assert.equal((await h.state()).messages.length,0);
  await review.fill(text+' por favor');await button('Enviar al chat').click();
  await panel.waitFor({state:'hidden'});
  await page.locator('.bubble.user').filter({hasText:text+' por favor'}).waitFor();
  await page.waitForFunction(()=>!document.querySelector('.voice-button').disabled);

  await mic.click();await button('Detener dictado').waitFor();
  await page.keyboard.press('Escape');await panel.waitFor({state:'hidden'});
  await button('Actividades').click();
  assert.equal(await page.evaluate(()=>window.audioTracks.every(t=>t.readyState==='ended')),true);
  await button('Agente').click();
  await page.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('denegado','NotAllowedError');};});
  await editor.fill('Conservar borrador');await mic.click();
  await page.getByText(/Permite el micrófono en los permisos/).waitFor();
  assert.equal(await panel.locator('.voice-transcript').innerText(),'Conservar borrador');
  await back.click();assert.equal(await editor.inputValue(),'Conservar borrador');
  await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});
  assert.equal(await mic.locator('svg').evaluate(el=>getComputedStyle(el).animationName),'none');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.evaluate(()=>{
    navigator.mediaDevices.getUserMedia=options=>new Promise(resolve=>{
      window.releasePermission=async()=>resolve(await window.getTestStream(options));
    });
  });
  await mic.click();await page.waitForFunction(()=>typeof window.releasePermission==='function');
  assert.equal(await panel.locator('.voice-impact strong').evaluate(el=>getComputedStyle(el).animationName),'none');
  assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth));
  await back.click();await mic.waitFor();
  await page.evaluate(()=>window.releasePermission());
  await page.waitForFunction(()=>window.audioTracks.every(t=>t.readyState==='ended'));
  assert.equal(await editor.inputValue(),'Conservar borrador');
  await page.evaluate(()=>{navigator.mediaDevices.getUserMedia=window.getTestStream;});
  await mic.click();await button('Detener dictado').waitFor();
  await page.evaluate(()=>window.audioTracks.at(-1).dispatchEvent(new Event('ended')));
  await page.getByText('Se desconectó el micrófono.').waitFor();
  assert.equal(await page.evaluate(()=>window.audioTracks.every(t=>t.readyState==='ended')),true);
  await back.click();
  console.log('Combo en vivo, edición y envío desde el panel: correctos.');
  console.log('Cancelación con permiso pendiente, interrupción y móvil con movimiento reducido: correctos.');
  console.log('Edición y envío manual, salida del chat y permiso denegado: correctos.');
} finally {await browser.close();await h.close();}
