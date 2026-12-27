// Integration test: start a LOCAL Wrangler preview with a fresh temporary --persist-to,
// apply migrations and seed one subscription there. Never touches a remote database.
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes,createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const dir=mkdtempSync(join(tmpdir(),'organizer-local-')), wrangler='./node_modules/.bin/wrangler';
const opts=['--env','preview','--local','--persist-to',dir];
const port=Number(process.env.TEST_LOCAL_PORT||17943),url=`http://localhost:${port}`;
const token=randomBytes(32).toString('hex'), digest=createHash('sha256').update(token).digest('hex');
let server,browser;
try {
 execFileSync(wrangler,['d1','migrations','apply','DB',...opts],{stdio:'inherit'});
 execFileSync(wrangler,['d1','execute','DB',...opts,'--command',`INSERT INTO accounts(id,google_sub) VALUES('local','test'); INSERT INTO sessions VALUES('${digest}','local',unixepoch()+1800); INSERT INTO organizer_entitlements(account_id,paid_until,started_at) VALUES('local',unixepoch()+1800,unixepoch()-3600);`],{stdio:'pipe'});
 server=spawn(wrangler,['dev',...opts,'--port',String(port),'--ip','127.0.0.1','--show-interactive-dev-session=false'],{stdio:'inherit'});
 let ready=false;for(let i=0;i<75;i++){if(server.exitCode!==null)break;try{ready=(await fetch(url+'/api/pay/plan')).ok}catch{}if(ready)break;await new Promise(r=>setTimeout(r,400))}assert.ok(ready,'local preview started');
 browser=await chromium.launch({headless:true}); const context=await browser.newContext();const p=await context.newPage();
 p.on('response',r=>{if(/\/api\/(presets|checks|pay\/plan)/.test(r.url()))console.log(r.request().method(),new URL(r.url()).pathname,r.status())});
 await p.goto(url);assert.equal((await (await p.request.get(url+'/api/pay/plan')).json()).plan,'free');
 const fixture=JSON.parse(readFileSync('.shipsite/plan/tool-specs.json','utf8'))[0].acceptance[0].files.tracks;
 await p.locator('[data-tool-input=tracks]').setInputFiles({name:'Room.mp3',mimeType:'audio/mpeg',buffer:Buffer.from(fixture.base64,'base64')});
 await p.locator('[data-tool-input=album]').fill('Room Sessions');await p.locator('[data-operation=edit] .save-row button[aria-disabled=false]').click();
 await p.locator('[data-receipt][data-state=verified]').waitFor();const dl=p.waitForEvent('download');await p.getByText('Download checked copy',{exact:true}).first().click();assert.ok((await dl).suggestedFilename().endsWith('.mp3'));
 const rule=p.locator('[data-operation=reuse]'),check=p.locator('[data-operation=missing]');
 await rule.locator('[data-tool-input=name]').fill('Room release');await rule.locator('[data-tool-primary]').click();await rule.locator('[data-shipsite-google-login]').waitFor();
 await check.locator('[data-tool-primary]').click();await check.locator('[data-shipsite-google-login]').waitFor();assert.equal(await p.locator('[data-receipt]').count(),1);
 await context.setExtraHTTPHeaders({Cookie:'__Host-session='+token});
 assert.equal((await (await p.request.get(url+'/api/pay/plan')).json()).plan,'organizer');
 await rule.locator('[data-tool-primary]').click();await rule.locator('[data-saved-presets]').selectOption('Room release');await rule.getByRole('button',{name:'Apply to selected tracks'}).click();await rule.locator('[data-preset-preview] li').waitFor();assert.match(await rule.locator('[data-preset-preview]').innerText(),/Room\.mp3.*Room Sessions/s);
 await check.locator('[data-tool-primary]').click();await check.locator('[data-tool-output] li').waitFor();assert.match(await check.locator('[data-tool-output]').innerText(),/Room\.mp3.*Artist/s);
 console.log('PASS: free download, both signed-out gates, authorized plan, named-album and absent-artist');
}finally{await browser?.close();if(server&&server.exitCode===null){const stopped=new Promise(r=>server.once('exit',r));server.kill('SIGTERM');await stopped}rmSync(dir,{recursive:true,force:true})}
