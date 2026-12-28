export const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store',Vary:'Cookie'}});
export const redirect=(url,cookie)=>new Response(null,{status:303,headers:{Location:url,'Cache-Control':'no-store',...(cookie?{'Set-Cookie':cookie}:{})}});
export const hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),x=>x.toString(16).padStart(2,'0')).join('');
const random=()=>crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','');
const cookie=(name,value,age)=>`__Host-${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${age}`;
const getCookie=(r,name)=>r.headers.get('Cookie')?.match(new RegExp(`(?:^|;\\s*)__Host-${name}=([\\w-]{32,128})(?:;|$)`))?.[1];
export async function account(r,env){const token=getCookie(r,'session');return token?env.DB.prepare('SELECT accounts.* FROM accounts JOIN sessions ON accounts.id=sessions.account_id WHERE token_hash=? AND expires_at>unixepoch()').bind(await hash(token)).first():null;}
export function unavailable(r,code,title,description){if(!r.headers.get('Accept')?.includes('text/html'))return json({error:code},503);return new Response(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} — Audio Metadata Editor</title><main style="font:18px/1.55 system-ui;color:#202c32;max-width:42em;margin:12vh auto;padding:1rem"><h1>${title}</h1><p>${description}</p><a href="/">Continue editing MP3s for free</a> · <a href="/contact/">Contact support</a></main></html>`,{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'}})}
export async function auth(r,env){const u=new URL(r.url),q=(sql,...args)=>env.DB.prepare(sql).bind(...args),callback=u.origin+'/api/auth/google/callback';
 if(u.pathname==='/api/auth/logout'){if(r.method!=='POST'||r.headers.get('Origin')!==u.origin)return json({error:'invalid_request'},403);await q('DELETE FROM sessions WHERE token_hash=?',await hash(getCookie(r,'session')||'')).run();return redirect('/',cookie('session','',0))}
 if(r.method!=='GET')return json({error:'method_not_allowed'},405);
 if(!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET)return unavailable(r,'google_auth_not_configured','Sign-in is not set up yet','Organizer needs an account. Free tag editing and checked downloads do not.');
 if(u.pathname==='/api/auth/google/start'){const dest=u.searchParams.get('return_to'),path=['/api/pay/checkout?plan=organizer','/api/pay/checkout?plan=organizer-year','/api/pay/portal'].includes(dest)?dest:'/',state=random(),proof=random();await env.DB.batch([q('DELETE FROM oauth_attempts WHERE expires_at<=unixepoch()'),q('INSERT INTO oauth_attempts VALUES(?,?,unixepoch()+600)',await hash(state+":"+proof),path)]);return redirect('https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:callback,response_type:'code',scope:'openid email profile',state}),cookie('oauth-'+state,proof,600))}
 if(u.pathname!=='/api/auth/google/callback')return json({error:'not_found'},404);
 const state=u.searchParams.get('state');
 if(!state||!/^[a-f0-9]{64}$/.test(state))return json({error:'invalid_callback'},400);
 const proof=getCookie(r,'oauth-'+state);
 if(!proof||!u.searchParams.get('code'))return json({error:'invalid_callback'},400);
 const attempt=await q('DELETE FROM oauth_attempts WHERE state_hash=? AND expires_at>unixepoch() RETURNING return_path',await hash(state+":"+proof)).first();if(!attempt)return json({error:'expired_state'},400);
 const token=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,code:u.searchParams.get('code'),grant_type:'authorization_code',redirect_uri:callback})});if(!token.ok)return json({error:'sign_in_failed'},403);const {access_token}=await token.json();const profile=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+access_token}});if(!profile.ok)return json({error:'sign_in_failed'},403);const user=await profile.json();if(!user.sub||!user.email_verified||!user.email)return json({error:'unverified_account'},403);
 const owner=await q('INSERT INTO accounts(id,google_sub,email) VALUES(?,?,?) ON CONFLICT(google_sub) DO UPDATE SET email=excluded.email RETURNING id',crypto.randomUUID(),user.sub,user.email).first();const session=random();await q('INSERT INTO sessions VALUES(?,?,unixepoch()+2592000)',await hash(session),owner.id).run();const response=redirect(attempt.return_path,cookie('session',session,2592000));
 response.headers.append('Set-Cookie',cookie('oauth-'+state,'',0));
 return response;
}
