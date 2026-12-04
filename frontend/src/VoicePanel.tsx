import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {ArrowUpRight, Mic, Pencil, Square, X} from 'lucide-react';
import type {VoicePhase} from './dictation';
import './voice-panel.css';

type Props = {
  phase:VoicePhase|null;
  note:string;
  draft:string;
  spoken:string;
  busy:boolean;
  change:(text:string)=>void;
  toggle:()=>void;
  close:()=>void;
  send:()=>void;
};

const statusText = {
  preparing:'Preparando el dictado…',
  permission:'Esperando permiso…',
  listening:'Escuchando',
  finishing:'Terminando la frase…',
};

export function VoicePanel({phase,note,draft,spoken,busy,change,toggle,close,send}:Props) {
  const dialog=useRef<HTMLDialogElement>(null);
  const preview=useRef<HTMLDivElement>(null);
  const field=useRef<HTMLTextAreaElement>(null);
  const [editing,setEditing]=useState(false);
  const words=spoken.match(/\S+/gu)||[];
  const count=words.length;
  const last=words.at(-1);
  const status=phase?statusText[phase]:editing?'Editando':'Revisión';
  const waiting=phase==='preparing'||phase==='permission';
  useLayoutEffect(()=>{
    const element=dialog.current!;
    element.showModal();
    return ()=>element.close();
  },[]);
  useLayoutEffect(()=>{
    if(phase&&preview.current) preview.current.scrollTop=preview.current.scrollHeight;
  },[phase,draft]);
  useEffect(()=>{
    if(editing&&field.current){
      field.current.focus();
      field.current.setSelectionRange(field.current.value.length,field.current.value.length);
    }
  },[editing]);

  return <dialog ref={dialog} className="voice-panel" aria-labelledby="voice-title"
    onCancel={event=>{event.preventDefault();close();}}>
    <div className="voice-heading">
      <h2 id="voice-title">Dictado de voz</h2>
      <button type="button" className="voice-close" aria-label="Volver al chat con el borrador" onClick={close}><X size={19}/></button>
    </div>
    <div className="voice-stage" data-live={phase==='listening'}>
      <div className="voice-signal"><Mic size={19}/><span role="status">{status}</span></div>
      <div className="voice-score" aria-label={'Combo de '+count+' palabras'}>
        <span>Combo</span><strong key={count}>×{count}</strong>
      </div>
      <div className="voice-impact" aria-hidden="true">
        <strong key={count+'-'+last} data-length={(last?.length||0)>14?'long':'short'}>{last||(phase==='listening'?'Habla ahora':phase?'Dictado':draft?'Tu mensaje':'Sin dictado')}</strong>
      </div>
      <div className="voice-meter" aria-hidden="true" key={count+'-'+last}>
        {[3,6,2,7,5,9,4,6,10,7,4,8,5,3,6,9,5,7,3,5,8,4,6,3].map((height,i)=><i key={i} style={{height:height*2,animationDelay:i*9+'ms'}}/>)}
      </div>
    </div>
    <div className="voice-review">
      <div className="voice-review-head"><h3 id="voice-draft-label">Tu mensaje</h3>
        {!phase&&!editing&&<button type="button" className="voice-edit" onClick={()=>setEditing(true)}><Pencil size={15}/>Modificar</button>}
      </div>
      {editing?<textarea ref={field} aria-labelledby="voice-draft-label" maxLength={2000} value={draft} onChange={event=>change(event.target.value)}/>:
        <div className="voice-transcript" ref={preview} aria-labelledby="voice-draft-label">
          {draft?draft.match(/\s+|\S+/gu)?.map((word,i)=>/\S/u.test(word)?<span key={i+'-'+word}>{word}</span>:word):
            <span className="voice-placeholder">Las palabras aparecerán aquí al hablar.</span>}
        </div>}
      {note&&<p role="status" className="voice-note">{note}</p>}
    </div>
    <div className="voice-actions">
      <button type="button" disabled={busy||phase==='finishing'} onClick={()=>{setEditing(false);toggle();}}>
        {phase?<Square size={14} fill="currentColor"/>:<Mic size={17}/>}
        {waiting?'Cancelar dictado':phase?'Detener dictado':draft?'Seguir dictando':'Dictar de nuevo'}
      </button>
      <button type="button" className="primary" disabled={busy||!!phase||!draft.trim()} onClick={send}>Enviar al chat <ArrowUpRight size={19}/></button>
    </div>
  </dialog>;
}
