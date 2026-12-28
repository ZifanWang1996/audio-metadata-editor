import type { NativeRouteProps } from './registry';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { Copy, renderCopy } from './InnerCopy';
import { ContactForm } from './ContactForm';
import { uiStringsFor } from '../../lib/ui-strings';
function isFreeFirstLink({href}: {href: string}) {
  return !/^\/(?:api\/auth(?:\/|$)|api\/pay\/checkout(?:[/?#]|$)|(?:sign-?in|login|checkout)(?:[/?#]|$))/i.test(href);
}
export default function ContactPage({config,content}:NativeRouteProps){
  const chromeConfig = config.publicSalesAllowed === true ? config : {
    ...config,
    nav: config.nav.filter(isFreeFirstLink),
    footerGroups: config.footerGroups?.map(group => ({...group, links: group.links.filter(isFreeFirstLink)})).filter(group => group.links.length > 0),
  };
  return <><SiteHeader config={chromeConfig}/><main id="main" className="shell inner contact"><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText)}</p><div className="contact-sheet"><ContactForm t={uiStringsFor(config.language)}/><div>{content.sections.map(s=><section id={s.id} key={s.id}><h2>{s.title}</h2><Copy text={s.body}/>{s.items?.map(item => <div key={item.title}><h3>{item.title}</h3><Copy text={item.body}/></div>)}</section>)}</div></div></main><SiteFooter config={chromeConfig}/></>}
