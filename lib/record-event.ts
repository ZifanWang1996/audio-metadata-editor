type EventName='page_view'|'pricing_view'|'task_start'|'task_complete'|'export';
interface MetricsWindow extends Window { __shipsiteEvents?: {name:string;path:string;at:string}[]; gtag?: (...args:unknown[])=>void; plausible?: (...args:unknown[])=>void; clarity?: (...args:unknown[])=>void }
export function recordEvent(name:EventName){
 if(navigator.doNotTrack==='1'||(navigator as Navigator & {globalPrivacyControl?: boolean}).globalPrivacyControl)return;
 const w=window as MetricsWindow, path=location.pathname, at=new Date().toISOString();
 const props=name==='page_view'||name==='pricing_view'?{}:{format:'mp3'};
 (w.__shipsiteEvents??=[]).push({name,path,at});
 if(process.env.NEXT_PUBLIC_BUILD_ENV==='production'){w.gtag?.('event',name,props);w.plausible?.(name,{props});w.clarity?.('event',name);w.clarity?.('set','funnel_step',name);}
 void fetch('/api/_site/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,path,at,props}),keepalive:true}).catch(()=>{});
}
