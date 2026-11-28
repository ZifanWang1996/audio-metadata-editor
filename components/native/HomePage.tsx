import type { NativeRouteProps } from './registry';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { uiStringsFor } from '../../lib/ui-strings';
import { Mp3Tool } from './Mp3Tool';
import { Copy } from './InnerCopy';

export default function HomePage({ route, config, content }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const intro = content.sections.find(section => section.id === 'tool');
  return <><SiteHeader config={config} currentPath={route.path} /><main className="shell home" id="main" tabIndex={-1}>
    <h1>{content.h1}</h1>
    <Mp3Tool t={t} title={intro?.title ?? t.tagsReady} hint={intro?.body} />
    <p className="lead home-lead">{content.heroText}</p>
    <div className="home-copy">{content.sections.map(section => <section className="home-notes" id={section.id === 'tool' ? 'editor-guide' : section.id} key={section.id}>
      {section.id !== 'tool' && <><h2>{section.title}</h2><Copy text={section.body} /></>}
      {section.items?.map(item => <div key={item.title}><h3>{item.title}</h3><Copy text={item.body} /></div>)}
      {section.steps && <ol>{section.steps.map(step => <li key={step.title}><h3>{step.title}</h3><Copy text={step.body} /></li>)}</ol>}
    </section>)}
    {!!content.faq?.length && <section className="reading-column"><h2>{t.faq}</h2>{content.faq.map(item => <details key={item.question}><summary>{item.question}</summary><Copy text={item.answer} /></details>)}</section>}</div>
  </main><SiteFooter config={config} /></>;
}
