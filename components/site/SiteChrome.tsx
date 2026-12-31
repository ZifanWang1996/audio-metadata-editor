'use client';

import { useEffect, useState } from 'react';
import { mayReport } from '../../lib/shipsite-events';
import { recordEvent } from '../../lib/record-event';
import { usePathname } from 'next/navigation';
import type { SiteConfig } from '../../lib/site-config';
import { uiStringsFor } from '../../lib/ui-strings';

const normalizePath = (path: string) => path.replace(/\/+$/, '') || '/';

export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath?: string }) {
  const routePath = usePathname();
  const pathname = normalizePath(currentPath ?? routePath ?? '/');
  useEffect(() => { recordEvent('page_view'); if (pathname === '/pricing') recordEvent('pricing_view'); }, [pathname]);
  const t = uiStringsFor(config.language);
  return <><a className="skip" href="#main">{t.skip}</a>
    <header className="shell masthead">
      <a className="brand" href="/">{config.brandLogo && <img src={config.brandLogo} width="34" height="34" alt="" />}{config.brandName}</a>
      <nav aria-label={t.nav}>{config.nav.map(link => <a key={link.href} href={link.href} aria-current={normalizePath(link.href) === pathname ? 'page' : undefined}>{link.label}</a>)}</nav>
    </header>
  </>;
}
export function SiteFooter({ config }: { config: SiteConfig }) {
  const t = uiStringsFor(config.language);
  return <footer className="site-footer"><div className="shell footer-layout"><strong>{config.brandName}</strong><nav aria-label={t.footerNav}>{config.footerGroups?.map(group => <div key={group.title}><strong>{group.title}</strong>{group.links.map(link => <a key={link.href} href={link.href}>{link.label}</a>)}</div>)}</nav>{config.footerNote && <p>{config.footerNote}</p>}<AnalyticsSettings config={config}/><a href="https://shipsite.ai">Made with ShipSite.ai</a></div></footer>;
}
const choiceKey = 'audio-editor:google-analytics:v1';
type Choice = 'allow' | 'decline' | 'unset';
const pages = new Map([
  ['/', 'editor'], ['/pricing', 'pricing'], ['/about', 'about'],
  ['/privacy', 'privacy'], ['/terms', 'terms'], ['/contact', 'contact'],
]);
const marker = /bot|crawl|spider|headless|lighthouse|webdriver|selenium|puppeteer|playwright|preview|probe|synthetic|monitor|prerender|audit|testing|(?:^|[^a-z])(?:qa|test|debug|staging|automation|e2e)(?:[^a-z]|$)/i;

function readChoice(): Choice {
  try {
    const value = localStorage.getItem(choiceKey);
    if (value === 'allow' || value === 'decline') return value;
  } catch { /* No storage, no permission. */ }
  return 'unset';
}

// Document lifetime, independent of React mounts and the local event bridge.
let visit: { client: string; controller: AbortController } | undefined;
let lastPage: string | undefined;
let withdrawn = false;
function stopGoogle() {
  visit?.controller.abort();
  visit = undefined;
}

function eligible() {
  const origin = process.env.NEXT_PUBLIC_SITE_URL;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string };
  const w = window as Window & { __shipsiteConsent?: boolean; doNotTrack?: string };
  return process.env.NEXT_PUBLIC_BUILD_ENV === 'production' && !!origin && origin === location.origin &&
    location.protocol === 'https:' && !location.port && window.top === window &&
    /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(location.hostname) &&
    !/\.(?:local|invalid|example|test|localhost|pages\.dev)$/i.test(location.hostname) &&
    !marker.test(origin) && !location.search && (!location.hash || location.hash === '#tool' || location.hash === '#main') &&
    !marker.test(document.referrer) && !!nav.userAgent && !marker.test(nav.userAgent) &&
    nav.webdriver === false && !nav.globalPrivacyControl &&
    [nav.doNotTrack, nav.msDoNotTrack, w.doNotTrack].every(v => v == null || v === '0' || v === 'unspecified') &&
    !Object.keys(window).some(k => /^(?:__?(?:shipsite.*(?:test|probe|qa|preview|debug)|playwright|puppeteer|webdriver)|Cypress)/i.test(k)) &&
    w.__shipsiteConsent !== false && mayReport() && !withdrawn && readChoice() === 'allow';
}

function AnalyticsSettings({config}: {config: SiteConfig}) {
  const pathname = usePathname();
  const [choice, setChoice] = useState<Choice>('unset');
  const [failed, setFailed] = useState(false);
  const id = (config as {analyticsTags?:{ga4?:string}}).analyticsTags?.ga4;
  useEffect(() => {
    function sync() {
      setChoice(readChoice());
      try {
        const page = pages.get(location.pathname.replace(/\/$/, '') || '/');
        if (!page || !id || !/^G-[A-Z0-9]{10}$/.test(id) || !eligible()) return stopGoogle();
        if (document.visibilityState !== 'visible' || page === lastPage) return;
        // Explicit GA4 web hits only. No vendor script, automatic fields or shared gtag queue.
        visit ??= {client: crypto.randomUUID(), controller: new AbortController()};
        lastPage = page;
        const fields = new URLSearchParams({v:'2', tid:id, cid:visit.client, en:'page_view', dt:page, 'ep.page_id':page, npa:'1', ads_data_redaction:'1'});
        void fetch(`https://www.google-analytics.com/g/collect?${fields}`, {
          method:'GET', mode:'no-cors', credentials:'omit', referrerPolicy:'no-referrer',
          redirect:'follow', cache:'no-store', signal:visit.controller.signal,
        }).catch(() => {});
      } catch { stopGoogle(); }
    }
    sync();
    window.addEventListener('storage', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.removeEventListener('storage', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [pathname, id, choice]);
  function choose(next: 'allow'|'decline') {
    withdrawn = true;
    stopGoogle();
    try {
      localStorage.setItem(choiceKey, next);
      withdrawn = next !== 'allow';
      setFailed(false);
      setChoice(next);
    } catch { setFailed(true); setChoice('unset'); }
  }
  return <details><summary style={{cursor:'pointer'}}>Google Analytics</summary>
    <p aria-live="polite">{failed ? 'Choice not saved. Analytics is off for this page.' : choice === 'allow' ? 'Page counts allowed where privacy settings permit.' : 'Optional Google page counts are off.'}</p>
    {choice !== 'allow' && <button type="button" onClick={() => choose('allow')}>Allow</button>}{' '}
    {choice !== 'decline' && <button type="button" onClick={() => choose('decline')}>{choice === 'allow' ? 'Withdraw consent' : 'Decline'}</button>}
  </details>;
}
