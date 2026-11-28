import type { NativeRouteProps } from './registry';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { Copy } from './InnerCopy';
export default function TermsPage({route,config,content}:NativeRouteProps){return <><SiteHeader config={config} currentPath={route.path}/><main id="main" className="shell inner terms"><h1>{content.h1}</h1><p className="lead">{content.heroText}</p><div className="terms-index"><nav aria-label={content.h1}>{content.sections.map(s=><a key={s.id} href={'#'+s.id}>{s.title}</a>)}</nav><div>{content.sections.map(s=><section id={s.id} key={s.id}><h2>{s.title}</h2><Copy text={s.body}/></section>)}{content.ctas?.map(c=><a key={c.href} href={c.href}>{c.label}</a>)}</div></div></main><SiteFooter config={config}/></>}
