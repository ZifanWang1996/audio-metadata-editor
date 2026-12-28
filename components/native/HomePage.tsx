import type { NativeRouteProps } from './registry';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { uiStringsFor } from '../../lib/ui-strings';
import { Mp3Tool } from './Mp3Tool';
import { Copy, renderCopy } from './InnerCopy';

export default function HomePage({ config, content }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const intro = content.sections.find(section => section.id === 'tool');
  return <><SiteHeader config={config} /><main className="shell home" id="main" tabIndex={-1}>
    <h1>{content.h1}</h1>
    <div id={intro?.id}><Mp3Tool t={t} title={intro?.title ?? t.tagsReady} hint={intro?.body} /></div>
    <p className="lead home-lead">{renderCopy(content.heroText)}</p>
    <div className="home-copy">{content.sections.map(section => <section className="home-notes" id={section.id === 'tool' ? 'editor-guide' : section.id} key={section.id}>
      {section.id !== 'tool' && <><h2>{section.title}</h2><Copy text={section.body} /></>}
      {section.items && ['how-tags-work','export-and-limits','prepare-a-library'].includes(section.id) ? <table className="field-reference" aria-label={section.title}><tbody>{section.items.map(item => <tr key={item.title}><th scope="row">{item.title}</th><td><Copy text={item.body} /></td></tr>)}</tbody></table> : section.items?.map(item => <div key={item.title}><h3>{item.title}</h3><Copy text={item.body} /></div>)}
      {section.steps && <ol className="task-sequence">{section.steps.map(step => <li key={step.title}><details><summary>{step.title}</summary><Copy text={step.body} /></details></li>)}</ol>}
    </section>)}
    <p><time dateTime="2026-11-28" itemProp="dateModified">{t.pageUpdated}</time></p>
    {!!content.faq?.length && <section className="reading-column"><h2>{t.faq}</h2>{content.faq.map(item => <details key={item.question}><summary>{item.question}</summary><Copy text={item.answer} /></details>)}</section>}</div>
  </main><SiteFooter config={config} /></>;
}
