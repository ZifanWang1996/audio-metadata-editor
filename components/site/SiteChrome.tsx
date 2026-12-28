'use client';

import { useEffect } from 'react';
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
  return <footer className="site-footer"><div className="shell footer-layout"><strong>{config.brandName}</strong><nav aria-label={t.footerNav}>{config.footerGroups?.map(group => <div key={group.title}><strong>{group.title}</strong>{group.links.map(link => <a key={link.href} href={link.href}>{link.label}</a>)}</div>)}</nav>{config.footerNote && <p>{config.footerNote}</p>}<a href="https://shipsite.ai">Made with ShipSite.ai</a></div></footer>;
}
