import type { NativeRouteProps } from './registry';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { Copy, renderCopy } from './InnerCopy';
export default function AboutPage({config,content}: NativeRouteProps){
  const salesAllowed = config.publicSalesAllowed === true;
  const availableLink = (link: { href: string; action?: string }) => salesAllowed || (
    link.action !== 'checkout' && link.action !== 'google_login' &&
    !/^\/(?:api\/pay\/checkout|api\/auth|login|sign-in|signin)(?:[/?#]|$)/i.test(link.href)
  );
  const chromeConfig = salesAllowed ? config : {
    ...config,
    publicSalesAllowed: false,
    nav: config.nav.filter(availableLink),
    navGroups: config.navGroups?.map(g => ({ ...g, items: g.items.filter(availableLink) })),
    footerGroups: config.footerGroups?.map(g => ({ ...g, links: g.links.filter(availableLink) })),
  };
  return <><SiteHeader config={chromeConfig}/><main id="main" className="shell inner about"><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText)}</p><div className="about-notes">{content.sections.map(s=><section key={s.id} id={s.id}><h2>{s.title}</h2><Copy text={s.body}/></section>)}</div>{content.ctas?.filter(availableLink).map(c=><a key={c.href} href={c.href}>{c.label}</a>)}</main><SiteFooter config={chromeConfig}/></>}
