import type { NativeRouteProps } from './registry';
import { SiteHeader, SiteFooter } from '../site/SiteChrome';
import { Copy } from './InnerCopy';
import { formatPrice, uiStringsFor } from '../../lib/ui-strings';
import pricing from '../../lib/pricing.json';

export default function PricingPage({ route, config, content }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const usd = (value: number) => formatPrice(value, 'USD', config.language);
  const [free, monthly, yearly] = pricing.tiers;
  const saved = Math.round((1 - yearly.price_usd / (12 * monthly.price_usd)) * 100);
  const cta = (id: string) => content.ctas?.find(c => c.product === id);
  return <><SiteHeader config={config} currentPath={route.path} />
    <main id="main" className="shell inner pricing">
      <h1>{content.h1}</h1><p className="lead">{content.heroText}</p>
      {content.sections.map(s => <section id={s.id} key={s.id}>
        {s.id === 'plans' ? <>
          <h2>{s.title}</h2>
          <div className="billing-grid" role="group" aria-label={t.billingInterval}>
            <input type="radio" name="billing" id="billing-month" defaultChecked={pricing.price_display.default_billing === 'month'} />
            <label htmlFor="billing-month">{t.monthly}</label>
            <input type="radio" name="billing" id="billing-year" defaultChecked={pricing.price_display.default_billing === 'year'} />
            <label htmlFor="billing-year">{t.yearly}</label>
            <div className="plan-grid">
              <article className="plan-card">
                <h3>{free.name}</h3><p className="price">{usd(free.price_usd)}</p>
                <ul>{free.entitlements.map(e => <li key={e}>{e}</li>)}</ul>
                {content.ctas?.filter(c => !c.product).map(c => <a key={c.href} className="control secondary" href={c.href}>{c.label}</a>)}
              </article>
              {[monthly, yearly].map(plan => {
                const annual = plan.billing_period === 'year';
                const action = cta(plan.id);
                return <article className={`plan-card paid ${annual ? 'annual' : 'monthly'}`} key={plan.id}>
                  <div className="plan-name"><h3>{plan.name}</h3>{monthly.most_popular && <span>{t.recommendedPlan}</span>}</div>
                  <p className="plan-amount"><strong className="price">{usd(annual ? plan.price_usd / 12 : plan.intro_offer?.price_usd ?? plan.price_usd)}</strong>{!annual && plan.intro_offer && <del>{usd(plan.price_usd)}</del>}<span>{!annual && plan.intro_offer ? t.firstMonth : t.perMonth}</span></p>
                  <p>{annual ? t.annualCharge.replace('{price}', usd(plan.price_usd)).replace('{savings}', String(saved)) : t.monthlyCharge.replace('{price}', usd(plan.price_usd))}</p>
                  <ul>{plan.entitlements.map(e => <li key={e}>{e}</li>)}</ul>
                  {action && <a className="control primary" href={`/api/pay/checkout?plan=${plan.id}`} data-shipsite-checkout data-product={plan.id}>{action.label}</a>}
                </article>;
              })}
            </div>
          </div>
        </> : <>
          <h2>{s.title}</h2><Copy text={s.body} />
          {s.table && <div className="plan-comparison"><table>
            <caption>{s.table.caption}{s.table.lastCheckedAt && <span> — <time dateTime={s.table.lastCheckedAt}>{new Intl.DateTimeFormat(config.language, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(s.table.lastCheckedAt))}</time></span>}</caption>
            <thead><tr>{s.table.columns.map(c => <th scope="col" key={c}>{c}</th>)}</tr></thead>
            <tbody>{s.table.rows.map(({cells}, i) => <tr key={i}>{cells.map((cell, j) => j === 0 ? <th scope="row" key={j}>{cell}</th> : <td key={j}>{cell}</td>)}</tr>)}</tbody>
          </table></div>}
          {s.id === 'faq' && content.faq?.map(item => <details key={item.question}><summary>{item.question}</summary><Copy text={item.answer} /></details>)}
        </>}
      </section>)}
    </main><SiteFooter config={config} /></>;
}
