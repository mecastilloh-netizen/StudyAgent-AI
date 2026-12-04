import React,{useEffect,useRef,useState} from 'react';
import {CircleAlert,X,ArrowUpRight,CheckCircle2,Clock3} from 'lucide-react';
import {Activity,State,dayText} from './data';
export function ClockArtwork({variant}:{variant:'hero'|'agenda'}){
 return <div className={'clock-art '+variant+'-art'} aria-hidden="true">
   <div className="clock-dial">
     <div className="clock-ticks"/>
     <div className="clock-face">
       <span className="dial-top">XII</span><span className="dial-right">III</span>
       <span className="dial-bottom">VI</span><span className="dial-left">IX</span>
       <i className="clock-hand short"/><i className="clock-hand long"/>
     </div>
   </div>
 </div>;
}

export type Notice = {id:number; message:string; kind:'success'|'error'};

export function Toast({notice}:{notice:Notice}){
 const [open,setOpen]=useState(true);
 useEffect(()=>{
   const timer=window.setTimeout(()=>setOpen(false),6500);
   return ()=>window.clearTimeout(timer);
 },[]);
 const error=notice.kind==='error';
 const Icon=error?CircleAlert:CheckCircle2;
 return <div className="toast" data-kind={notice.kind} hidden={!open} inert={!open} onClick={()=>setOpen(false)}>
   <Icon size={19} aria-hidden="true"/>
   <span role={error?'alert':'status'}>{notice.message}</span>
   <button className="icon" aria-label="Cerrar aviso"><X size={16}/></button>
 </div>;
}

export function Modal({title,close,children}:{title:string;close:()=>void;children:React.ReactNode}){const ref=useRef<HTMLDialogElement>(null);useEffect(()=>{ref.current?.showModal();},[]);return <dialog ref={ref} onCancel={close}><div className="spread"><h2>{title}</h2><button className="icon" aria-label="Cerrar" onClick={close}><X/></button></div>{children}</dialog>;}
export function Pill({children,kind=''}:{children:React.ReactNode;kind?:string}){return <span className={'pill '+kind}>{children}</span>;}
export function Empty({children}:{children:React.ReactNode}){return <p className="empty">{children}</p>;}
export function Section({title,action,click,children}:{title:string;action?:string;click?:()=>void;children:React.ReactNode}){return <section className="card"><div className="spread"><h2>{title}</h2>{action&&<button className="link" onClick={click}>{action} <ArrowUpRight size={15}/></button>}</div>{children}</section>;}
export function Rows({rows,s,onEdit}:{rows:Activity[];s:State;onEdit:(a:Activity)=>void}){return <div className="rows">{rows.length?rows.map(a=>{const sub=s.subjects.find(x=>x.id===a.subject);return <button className="row" key={a.id} onClick={()=>onEdit(a)}><span className="datebox"><b>{a.due.slice(8)}</b>{dayText(a.due,{month:'short'}).replace('.','')}</span><span className="rowtitle"><strong>{a.title}</strong><small><i style={{background:sub?.color}}/>{sub?.name||'Sin materia'} · {a.type}</small></span><span className="duration"><Clock3 size={13}/>{a.minutes} min</span>{a.done?<CheckCircle2 size={19}/>:<Pill kind={a.priority}>{a.priority}</Pill>}</button>}):<Empty>No hay actividades en esta vista.</Empty>}</div>;}

