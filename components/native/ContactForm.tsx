'use client';
import {useState,type FormEvent} from 'react';
import type {UiStrings} from '../../lib/ui-strings';
export function ContactForm({t}:{t:UiStrings}) {
 const [status,setStatus]=useState(''),[pending,setPending]=useState(false);
 async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();if(pending)return;const form=event.currentTarget;const data=new FormData(form);setPending(true);setStatus(t.contactSending);try{const r=await fetch(form.action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(data))});const result=await r.json();if(!r.ok||!result.ok)throw Error();form.reset();setStatus(t.contactSent);}catch{setStatus(t.contactFailed);}finally{setPending(false);}}
 return <form className="contact-form" data-shipsite-contact action="/api/_site/contact" method="post" onSubmit={submit}><label>{t.contactEmail}<input type="email" name="email" autoComplete="email" required maxLength={254}/></label><label>{t.contactMessage}<textarea name="message" rows={6} required maxLength={5000}/></label><button type="submit" className="control primary" disabled={pending}>{t.contactSubmit}</button><p data-shipsite-status role="status" aria-live="polite">{status}</p></form>;
}
