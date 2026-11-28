import type { NativeRouteProps } from './registry';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { Copy } from './InnerCopy';
export default function PrivacyPage({route,config,content}:NativeRouteProps){return <><SiteHeader config={config} currentPath={route.path}/><main id="main" className="shell inner privacy"><div className="reading-column"><h1>{content.h1}</h1><p className="lead">{content.heroText}</p>{content.sections.map(s=><section id={s.id} key={s.id}><h2>{s.title}</h2><Copy text={s.body}/></section>)}{content.ctas?.map(c=><a key={c.href} href={c.href}>{c.label}</a>)}</div></main><SiteFooter config={config}/></>}
