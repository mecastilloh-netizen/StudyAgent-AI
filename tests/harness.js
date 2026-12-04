import {mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {service,root} from '../backend/server.js';
export async function harness(dir=mkdtempSync(join(tmpdir(),'studyagent-'))){
 const s=service(dir);const http=await new Promise(ok=>{const h=s.app.listen(0,'127.0.0.1',()=>ok(h));});
 const url='http://127.0.0.1:'+http.address().port;
 const {token}=await(await fetch(url+'/api/session')).json();
 async function api(path,method='GET',body,space='demo'){const r=await fetch(url+'/api/'+space+'/'+path,{method,headers:{'Content-Type':'application/json','X-Study-Token':token},...(body?{body:JSON.stringify(body)}:{})});const data=await r.json();if(!r.ok)throw new Error(data.error);return data;}
 return {dir,url,api,state:()=>api('state'),ask:(input,extra)=>api('agent','POST',{input,...extra}),close:async()=>{await new Promise(ok=>http.close(ok));s.close();}};
}
export function evidence(name,body){const dir=process.env.STUDY_EVIDENCE||join(root,'docs','resultados');mkdirSync(dir,{recursive:true});writeFileSync(join(dir,name+'.json'),JSON.stringify(body,null,2));}

