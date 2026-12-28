const routes = new Set(['/','/pricing/','/terms/','/privacy/','/about/','/contact/']);
const names = new Set(['page_view','pricing_view','task_start','task_complete','export']);
export async function handleEvents(req,env){
 const reply=(status)=>new Response(null,{status,headers:{'Cache-Control':'no-store'}});
 if(req.headers.get('DNT')==='1'||req.headers.get('Sec-GPC')==='1')return reply(204);
 if(req.method!=='POST')return reply(405);
 if(req.headers.has('Origin') && req.headers.get('Origin')!==new URL(req.url).origin)return reply(403);
 const text=await req.text();if(text.length>2048)return reply(413);
 let data;try{data=JSON.parse(text)}catch{return reply(400)}
 if(!data || !names.has(data.name)||!routes.has(data.path))return reply(400);
 // Never accept raw client properties: filenames, tags and user input stay local.
 const props=data.props?.format==='mp3'?{format:'mp3'}:{};
 if(req.headers.get('x-shipsite-probe')==='1'||req.headers.has('x-shipsite-qa-visit')||
    [1,true,'1','true'].includes(data.props?.probe))props.probe=1;
 const minute=Math.floor(Date.now()/60000);
 const who=(env.SHIPSITE_ENVIRONMENT!=='production' && req.headers.get('x-shipsite-qa-visit'))||req.headers.get('CF-Connecting-IP')||'-';
 const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
 try{const key=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(minute+':'+who)));
 const count=await env.DB.prepare('INSERT INTO event_windows VALUES (?,?,1) ON CONFLICT(visitor,minute) DO UPDATE SET hits=hits+1 RETURNING hits').bind(key,minute).first();if(count.hits>100)return reply(429);
 await env.DB.batch([env.DB.prepare('DELETE FROM event_windows WHERE minute<?').bind(minute-1),env.DB.prepare('DELETE FROM shipsite_events WHERE occurred_at<?').bind(new Date(Date.now()-90*86400000).toISOString()),env.DB.prepare('INSERT INTO shipsite_events VALUES (?,?,?,?,?)').bind('evt_'+hex(crypto.getRandomValues(new Uint8Array(8))),data.name,data.path,JSON.stringify(props),new Date().toISOString())]);return reply(204);
 }catch{return reply(503)}
}
