import type { NativeRouteProps } from './registry';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { Copy, renderCopy } from './InnerCopy';
export default function AboutPage({config,content}: NativeRouteProps){return <><SiteHeader config={config}/><main id="main" className="shell inner about"><h1>{content.h1}</h1><p className="lead">{renderCopy(content.heroText)}</p><div className="about-notes">{content.sections.map(s=><section key={s.id} id={s.id}><h2>{s.title}</h2><Copy text={s.body}/></section>)}</div>{content.ctas?.map(c=><a key={c.href} href={c.href}>{c.label}</a>)}</main><SiteFooter config={config}/></>}
