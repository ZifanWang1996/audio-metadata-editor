import type { NativeRouteProps } from './registry';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { Copy, renderCopy } from './InnerCopy';

export default function TermsPage({ config, content }: NativeRouteProps) {
  const billingAvailable = config.publicSalesAllowed === true && config.runtimeCapabilityTruth?.billingE2E === true;
  // Copy turns the payment-help section's Markdown into a live portal link.
  // Omit the billing instructions themselves, not just the anchor.
  const sections = billingAvailable ? content.sections : content.sections.filter(section =>
    section.id !== 'subscriptions' && section.id !== 'payment-help' && !section.body.includes('/api/pay/portal')
  );
  return <><SiteHeader config={config} /><main id="main" className="shell inner terms">
    <h1 id={billingAvailable ? undefined : 'terms'}>{content.h1}</h1>
    {billingAvailable && <p className="lead">{renderCopy(content.heroText)}</p>}
    <div className="terms-index">
      <nav aria-label={content.h1}>{sections.map(s => <a key={s.id} href={'#' + s.id}>{s.title}</a>)}</nav>
      <div>{sections.map(s => <section id={s.id} key={s.id}><h2>{s.title}</h2><Copy text={s.body} /></section>)}</div>
    </div>
  </main><SiteFooter config={config} /></>;
}
