import type { PublicCheck } from '../services/publicChecks';
import type { VisitPlan } from '../services/providerVisitPlan';
import { visitDecisions } from '../services/visitDecisions';

export function VisitDecisions({ plan, checks }: { plan: VisitPlan; checks: readonly PublicCheck[] }) {
  const { focus, actions, guard } = visitDecisions(plan, checks);
  const active = actions[0];
  return (
    <details className="visit-decisions" data-testid="visit-decisions">
      <summary>
        <span>Plan the conversation</span>
        <small className={active?.status === 'Disputed' ? 'decision-dispute' : 'visit-reported'}>
          {active?.status === 'Disputed'
            ? 'Disputed'
            : guard
              ? 'Check identity'
              : (active?.due ?? 'Discovery & TPS')}
        </small>
      </summary>
      <div className="decision-body">
        {guard && <p className="decision-guard">{guard}</p>}
        <div className="decision-lead">
          <p>
            <strong>{focus.topic}</strong> · {focus.who}
          </p>
          {active === focus && (
            <p>
              Field check · {active.status} · {active.due} {active.date}
            </p>
          )}
          {focus.source && <p className="decision-source">{focus.source}</p>}
        </div>
        <dl className="decision-steps">
          <div>
            <dt>Discovery</dt>
            <dd>{focus.ask}</dd>
          </div>
          <div>
            <dt>Total Provider Selling</dt>
            <dd>{focus.next}</dd>
          </div>
          <div>
            <dt>Coaching</dt>
            <dd>{focus.coach}</dd>
          </div>
        </dl>
        {focus.products.length > 0 && (
          <div className="decision-products">
            <p>Ask about these workflows only after confirming what crews use.</p>
            {focus.products.map((p) => (
              <p key={p.label}>
                <strong>{p.label}</strong> · {p.ask}
              </p>
            ))}
          </div>
        )}
        {actions.length > 0 && (
          <section aria-label="Field follow-ups">
            <h5>Field checks · {actions.length}</h5>
            <p className="decision-source">Pending independent review. Follow-up dates use UTC.</p>
            <ol className="decision-list">
              {actions.map((a, i) => (
                <li key={i}>
                  <p>
                    <strong>{a.topic}</strong> · {a.status}
                  </p>
                  <p>
                    {a.due} {a.date} · {a.nextStep}
                  </p>
                  {a.reported && <p>Reported · {a.reported}</p>}
                  {a.source && <p className="decision-source">{a.source}</p>}
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </details>
  );
}
