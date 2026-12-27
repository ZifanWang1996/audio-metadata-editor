// Operations are released only after a session, ownership and current entitlement check.
const reply=(status,body)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie'}});
const fail=(status,error)=>reply(status,{error});
const digest=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),x=>x.toString(16).padStart(2,'0')).join('');
const uuid=/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const plain=obj=>Boolean(obj)&&typeof obj==='object'&&!Array.isArray(obj);
function normalizePreset(body){
 if(!plain(body)||Object.keys(body).length!==2||typeof body.name!=='string'||!Array.isArray(body.operations))return null;
 const name=body.name.trim(),ops=body.operations;
 if(!name||[...name].length>80||!ops.length||ops.length>3)return null;
 const seen=new Set(),operations=[];
 for(const item of ops){
  if(!plain(item)||!['album','artist','title'].includes(item.field)||seen.has(item.field))return null;
  seen.add(item.field);
  if(item.op==='remove'&&Object.keys(item).length===2)operations.push({field:item.field,op:'remove'});
  else if(item.op==='set'&&Object.keys(item).length===3&&typeof item.value==='string'&&item.value.trim()&&[...item.value].length<=256)operations.push({field:item.field,op:'set',value:item.value});
  else return null;
 }
 return {name,operations};
}
export function organizerPath(path){return /^\/api\/(presets(?:\/|$)|checks\/authorize$)/.test(path)}
export async function handleOrganizer(request,env){
 const {origin,pathname:path}=new URL(request.url),method=request.method;
 const match=path.match(/^\/api\/presets\/([a-zA-Z0-9_-]{1,80})(\/apply)?$/);
 const kind=path==='/api/presets'?(method==='GET'?'list':method==='POST'?'save':null):path==='/api/checks/authorize'&&method==='POST'?'check':match?(match[2]&&method==='POST'?'apply':!match[2]&&method==='DELETE'?'delete':null):null;
 if(!kind)return fail(405,'method_not_allowed');
 if(method!=='GET'&&request.headers.get('Origin')!==origin)return fail(403,'invalid_origin');
 const token=request.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-session=([\w-]{32,128})(?:;|$)/)?.[1];
 if(!token)return fail(401,'unauthenticated');
 try{
 const db=env.DB,q=(sql,...args)=>db.prepare(sql).bind(...args),hash=await digest(token);
 const session=await q('SELECT account_id FROM sessions WHERE token_hash=? AND expires_at>unixepoch()',hash).first();
 if(!session)return fail(401,'unauthenticated');
 const owner=session.account_id, guard='EXISTS(SELECT 1 FROM sessions JOIN organizer_entitlements USING(account_id) WHERE token_hash=? AND account_id=? AND expires_at>unixepoch() AND paid_until>unixepoch())';
 if(kind!=='delete'&&!(await q('SELECT 1 WHERE '+guard,hash,owner).first()))return fail(403,'organizer_required');
 const max={list:60,delete:20,save:10,apply:12,check:12}[kind];
 const [,rate]=await db.batch([q('DELETE FROM organizer_rate WHERE minute<unixepoch()/60-1'),q('INSERT INTO organizer_rate VALUES(?,?,unixepoch()/60,1) ON CONFLICT(account_id,kind,minute) DO UPDATE SET hits=hits+1 RETURNING hits',owner,kind)]);
 if(rate.results[0].hits>max)return fail(429,'rate_limited');
 if(kind==='list')return reply(200,{presets:(await q('SELECT id,name FROM presets WHERE account_id=? ORDER BY created_at,id',owner).all()).results});
 const id=match?.[1]||null;
 if(kind==='delete')return reply(200,{deleted:!!(await q('DELETE FROM presets WHERE id=? AND account_id=?',id,owner).run()).meta.changes});
 const key=request.headers.get('Idempotency-Key');if(!key||!uuid.test(key))return fail(400,'invalid_request');
 if(!request.headers.get('Content-Type')?.startsWith('application/json'))return fail(415,'invalid_request');
 const reader=request.body?.getReader(),bytes=[];let size=0;
 if(reader)while(true){const {done,value}=await reader.read();if(done)break;if((size+=value.length)>16384){await reader.cancel();return fail(413,'invalid_request')}bytes.push(value)}
 let body;try{body=JSON.parse(await new Blob(bytes).text())}catch{return fail(400,'invalid_request')}
 const preset=kind==='save'?normalizePreset(body):null;
 if(kind==='save'?!preset:!plain(body)||Object.keys(body).length)return fail(400,kind==='save'?'invalid_preset':'invalid_request');
 const fingerprint=await digest(JSON.stringify([kind,id,preset])),fresh=kind==='save'?'p_'+crypto.randomUUID():id;
 const queries=[q('DELETE FROM operation_receipts WHERE expires_at<=unixepoch()'),q(`INSERT INTO operation_receipts(account_id,key,kind,request_hash,preset_id,expires_at) SELECT ?,?,?,?,?,unixepoch()+86400 WHERE ${guard} AND (?!=\u0027apply\u0027 OR EXISTS(SELECT 1 FROM presets WHERE account_id=? AND id=?)) ON CONFLICT(account_id,key) DO NOTHING`,owner,key,kind,fingerprint,fresh,hash,owner,kind,owner,id)];
 if(preset)queries.push(q('INSERT INTO presets SELECT ?,?,?,?,unixepoch() WHERE EXISTS(SELECT 1 FROM operation_receipts WHERE account_id=? AND key=? AND preset_id=?)',fresh,owner,preset.name,JSON.stringify(preset.operations),owner,key,fresh));
 queries.push(q(`SELECT r.*,p.name,p.operations_json FROM operation_receipts r LEFT JOIN presets p ON p.account_id=r.account_id AND p.id=r.preset_id WHERE r.account_id=? AND r.key=? AND ${guard}`,owner,key,hash,owner));
 const result=(await db.batch(queries)).at(-1).results[0];
 if(!result)return fail(kind==='apply'?404:403,kind==='apply'?'preset_not_found':'organizer_required');
 if(result.request_hash!==fingerprint)return fail(409,'key_conflict');
 if(kind!=='check'&&!result.name)return fail(404,'preset_not_found');
 return reply(200,kind==='save'?{id:result.preset_id,name:result.name}:kind==='apply'?{operations:JSON.parse(result.operations_json),remaining:result.remaining}:{authorized:true,remaining:result.remaining});
 }catch(error){const message=String(error?.cause||error);if(message.includes('preset_limit'))return fail(409,'preset_limit');if(message.includes('used BETWEEN'))return fail(429,'allowance_exhausted');return fail(503,'service_unavailable')}
}
