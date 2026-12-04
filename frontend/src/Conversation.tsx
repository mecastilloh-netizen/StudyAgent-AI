import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {ArrowUp, CornerUpLeft, MessageSquare, Mic, Square, Plus} from 'lucide-react';
import {State} from './data';
import {DictationSession, type VoicePhase} from './dictation';

const prompts = [
  '¿Qué hago primero?',
  '¿Qué clases tengo hoy?',
  '¿Cuál es mi próxima entrega?',
  'Agrega una clase al calendario',
  'Organiza mi semana',
  'Quiero registrar una entrega',
];

type Props = {
  state: State;
  busy: boolean;
  demo: boolean;
  sendMessage: (text: string) => Promise<boolean>;
  enableLocal: () => Promise<void>;
};

export function Conversation({state, busy, demo, sendMessage, enableLocal}: Props) {
  const [draft, setDraft] = useState('');
  const [voicePhase,setVoicePhase] = useState<VoicePhase | null>(null);
  const [voiceNote,setVoiceNote] = useState('');
  const voice = useRef<DictationSession | null>(null);
  const wordLayer = useRef<HTMLDivElement>(null);
  const [limit, setLimit] = useState(20);
  const [outgoing, setOutgoing] = useState<{text: string; previousId?: number} | null>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const submission = useRef(false);
  const previousHeight = useRef(0);
  const messages = state.messages.slice(-limit);
  const preference = state.preferences[0];
  const simulated = demo || preference.provider === 'simulado';
  const lastId = messages.at(-1)?.id;

  const pendingText = outgoing && lastId === outgoing.previousId ? outgoing.text : '';
  const suggestions = !state.messages.length ? ['¿Cómo me puedes ayudar?', ...prompts] : prompts;

  useEffect(() => {
    const panel = transcript.current;
    if (!panel) return;
    if (previousHeight.current) {
      panel.scrollTop += panel.scrollHeight - previousHeight.current;
      previousHeight.current = 0;
    } else if (following.current) {
      const latest = panel.querySelector<HTMLElement>('.message-row:last-child');
      panel.scrollTop = panel.scrollHeight - Math.max(panel.clientHeight, latest?.offsetHeight ?? 0);
    }
  }, [lastId, limit, pendingText]);

  useEffect(() => {
    const stopWhenHidden = () => { if (document.hidden) voice.current?.stop(); };
    document.addEventListener('visibilitychange',stopWhenHidden);
    return () => {
      document.removeEventListener('visibilitychange',stopWhenHidden);
      voice.current?.dispose();
      voice.current = null;
    };
  },[]);

  useEffect(() => {
    if (busy) voice.current?.stop();
  },[busy]);

  useLayoutEffect(() => {
    if (wordLayer.current) wordLayer.current.scrollTop = wordLayer.current.scrollHeight;
  },[voicePhase,draft]);

  function toggleVoice() {
    if (voice.current) { voice.current.stop(); return; }
    if (busy) return;
    if (draft.length >= 2000) { setVoiceNote('El mensaje ya tiene 2000 caracteres.'); return; }
    const prefix = draft;
    const session = new DictationSession({
      phase:setVoicePhase,
      text:spoken => {
        const separator = prefix && spoken && !/\s$/u.test(prefix) ? ' ' : '';
        const text = prefix + separator + spoken;
        setDraft(text.slice(0,2000));
        if (text.length >= 2000) voice.current?.stop('Alcanzaste el límite de 2000 caracteres.');
      },
      end:message => {
        voice.current = null;
        setVoicePhase(null);
        setVoiceNote(message);
        editor.current?.focus({preventScroll:true});
      },
    });
    voice.current = session;
    setVoiceNote('');
    setVoicePhase('preparing');
    void session.start();
  }

  const voiceStatus = voicePhase ? {
    preparing:'Preparando el dictado en español…',
    permission:'Esperando permiso para usar el micrófono…',
    listening:'Escuchando… Detén el dictado para editar o enviar.',
    finishing:'Completando la última frase…',
  }[voicePhase] : voiceNote;
  const micLabel = voicePhase==='preparing'||voicePhase==='permission' ? 'Cancelar dictado' : voicePhase ? 'Detener dictado' : 'Dictar mensaje';

  function choosePrompt(text: string) {
    setVoiceNote('');
    setDraft(text);
    editor.current?.focus();
  }

  async function send() {
    const text = draft.trim();
    if (!text || busy || voice.current || submission.current) return;
    setVoiceNote('');
    submission.current = true;
    following.current = true;
    setOutgoing({text, previousId: lastId});
    setDraft('');
    try {
      if (!await sendMessage(text)) setDraft(current => current || text);
    } finally {
      setOutgoing(null);
      submission.current = false;
    }
  }

  return <section className="conversation" aria-label="Conversación">
    <div className="conversation-head">
      <img className="chat-mark" src="/marca/emblema.png" alt=""/>
      <div>
        <h2>StudyAgent</h2>
        <small>{simulated ? 'Simulación por reglas' : 'Modelo · '+preference.model}</small>
      </div>
      {!demo && simulated && <button className="model-switch" disabled={busy} onClick={enableLocal}>Usar IA local</button>}
    </div>
    <div className="transcript" ref={transcript} role="log" aria-label="Mensajes" aria-live="polite" onScroll={e => {
      const panel = e.currentTarget;
      following.current = panel.scrollHeight - panel.scrollTop - panel.clientHeight < 64;
    }}>
      {state.messages.length > limit && <button className="older" onClick={() => {
        previousHeight.current = transcript.current?.scrollHeight || 0;
        setLimit(n => n + 20);
      }}>Ver mensajes anteriores</button>}
      {!messages.length && !pendingText && <div className="chat-welcome">
        <MessageSquare aria-hidden="true" size={28}/>
        <h3>¿Por dónde empezamos?</h3>
        <p>{demo ? 'Ejecuta un escenario para seguir la conversación aquí.' : 'Cuéntame qué tienes pendiente o elige una de las preguntas de abajo.'}</p>
      </div>}
      {messages.map(message => <div key={message.id} className={'message-row '+message.role}>
        {message.role === 'assistant' && <img src="/marca/emblema.png" alt="" className="message-mark"/>}
        <div className={'bubble '+message.role}><small>{message.role === 'user' ? 'Tú' : 'StudyAgent'}</small>{message.content}</div>
      </div>)}
      {pendingText && <div className="message-row user"><div className="bubble user"><small>Tú</small>{pendingText}</div></div>}
    </div>
    <form className="composer" onSubmit={e => {e.preventDefault(); void send();}}>
      {!demo && <div className="prompt-list" role="group" aria-label="Sugerencias de preguntas">
        {suggestions.map(text => <button key={text} type="button" disabled={busy || !!voicePhase} onClick={() => choosePrompt(text)}>
          <Plus size={13} aria-hidden="true"/>{text}
        </button>)}
      </div>}
      <div className="compose-field">
        <div className="draft-editor" data-dictating={!!voicePhase}>
        <textarea readOnly={!!voicePhase} ref={editor} aria-label="Mensaje" value={draft} maxLength={2000} rows={2}
          placeholder={demo ? 'Responde al escenario…' : 'Escribe tu mensaje…'}
          onChange={e => {setVoiceNote('');setDraft(e.target.value);}} onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send();
            }
          }}/>
        {voicePhase && <div className="dictated-words" ref={wordLayer} aria-hidden="true">
          {(draft.match(/\s+|\S+/gu)||[]).map((word,index)=>/\S/u.test(word)
            ? <span key={index+'-'+word}>{word}</span> : word)}
        </div>}
        </div>
        <button type="button" className="voice-button" data-phase={voicePhase||'idle'}
          disabled={(busy && !voicePhase) || voicePhase==='finishing'} aria-label={micLabel} title={micLabel}
          aria-pressed={!!voicePhase} onClick={toggleVoice}>
          {voicePhase ? <Square size={15} fill="currentColor"/> : <Mic size={19}/>}
        </button>
        <button type="submit" className="send-message" disabled={busy || !!voicePhase || !draft.trim()} aria-label="Enviar" title="Enviar">
          <ArrowUp size={20} strokeWidth={2.8}/>
        </button>
      </div>
      <div className="composer-foot"><small role="status">{busy ? 'StudyAgent está preparando la respuesta…' : voiceStatus}</small>
        <small className="key-help"><CornerUpLeft size={12}/> Enter envía · Mayús + Enter añade una línea</small>
      </div>
    </form>
  </section>;
}
