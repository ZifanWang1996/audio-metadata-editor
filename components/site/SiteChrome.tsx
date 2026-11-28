import type { SiteConfig } from '../../lib/site-config';
import { uiStringsFor } from '../../lib/ui-strings';

export function SiteHeader({ config, currentPath }: { config: SiteConfig; currentPath: string }) {
  const t = uiStringsFor(config.language);
  return <><a className="skip" href="#main">{t.skip}</a><header className="shell masthead"><a className="brand" href="/">{config.brandLogo && <img src={config.brandLogo} width="34" height="34" alt="" />}{config.brandName}</a><nav aria-label={t.nav}>{config.nav.map(link => <a key={link.href} href={link.href} aria-current={link.href === currentPath ? 'page' : undefined}>{link.label}</a>)}</nav><a className="sign-in" href="/api/auth/google/start" data-shipsite-google-login>{t.signIn}</a></header></>;
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const t = uiStringsFor(config.language);
  return <footer className="site-footer"><div className="shell footer-layout"><strong>{config.brandName}</strong><nav aria-label={t.footerNav}>{config.footerGroups?.map(group => <div key={group.title}><strong>{group.title}</strong>{group.links.map(link => <a key={link.href} href={link.href}>{link.label}</a>)}</div>)}</nav>{config.footerNote && <p>{config.footerNote}</p>}</div></footer>;
}
