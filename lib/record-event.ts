import { mayReport } from './shipsite-events';
const recent = new Map<string,number>();
type EventName='page_view'|'pricing_view'|'task_start'|'task_complete'|'export';
interface MetricsWindow extends Window { __shipsiteConsent?:boolean; __shipsiteEvents?: {name:string;path:string;at:string;props:object}[]; gtag?: (...args:unknown[])=>void; plausible?: (...args:unknown[])=>void; clarity?: (...args:unknown[])=>void }
export function recordEvent(name:EventName){
 if(!mayReport() || (window as MetricsWindow).__shipsiteConsent===false || navigator.doNotTrack==='1'||(navigator as Navigator & {globalPrivacyControl?: boolean}).globalPrivacyControl)return;
 const w=window as MetricsWindow, path=location.pathname, at=new Date().toISOString();
 if(!['/','/pricing/','/terms/','/privacy/','/about/','/contact/'].includes(path))return;
 const probe=navigator.webdriver===true;
 const key=`${name}:${path}:${probe}`, now=Date.now();
 if(now-(recent.get(key)??0)<1000)return;
 recent.set(key,now);
 const props:{format?:string;probe?:1}=name==='page_view'||name==='pricing_view'?{}:{format:'mp3'};
 if(probe)props.probe=1;
 (w.__shipsiteEvents??=[]).push({name,path,at,props});
 if(!probe && process.env.NEXT_PUBLIC_BUILD_ENV==='production'){w.gtag?.('event',name,props);w.plausible?.(name,{props});w.clarity?.('event',name);w.clarity?.('set','funnel_step',name);}
 void fetch('/api/_site/events',{method:'POST',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,path,at,props}),keepalive:true}).catch(()=>{});
}
