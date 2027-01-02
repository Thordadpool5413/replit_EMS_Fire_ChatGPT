import { parseProviderProfileRef, providerProfileHref } from '../navigation/providerProfileUrl';
import { reviewSection } from '../services/visitEvidence';
import { evidenceRequests, rosterReview } from '../services/retainedTrace';
import { WeeklyVisits } from './WeeklyVisits';
import { tasksFor } from '../services/weeklyVisits';
import { CheckHistory, useChecks } from './PublicChecks';
import { VisitDecisions } from './VisitDecisions';
import { visitDecisionText } from '../services/visitDecisions';
import { TopicHistory, VisitResearch } from './AccountResearch';
import { VisitCheck } from './VisitCheck';
import { useState } from 'react';
import { visitPlanText, type VisitPlan } from '../services/providerVisitPlan';

function Citation({ source }: { source: NonNullable<VisitPlan['context']>['source'] }) {
  return (
    <a href={source.url} target="_blank" rel="noreferrer">
      {source.label} · {source.date}
    </a>
  );
}

export function ProviderVisit({ plan, partial }: { plan: VisitPlan; partial: boolean }) {
  const [copy, setCopy] = useState<'idle' | 'done' | 'manual'>('idle');
  const history = useChecks(plan.route, plan.name);
  const hold = rosterReview(plan.route);
  const counterpart = hold && parseProviderProfileRef(hold.counterpart);
  const tasks = tasksFor(plan.route, plan.name);
  const text = () =>
    [
      partial ? 'Partial record. Some sources could not be loaded.' : '',
      visitPlanText(plan),
      hold && !tasks.some(t => t.question === hold.question) ? hold.question : '',
      ...tasks.map((t) => 'Verify · ' + t.label + ' · ' + t.question),
      visitDecisionText(plan, history.rows),
    ]
      .filter(Boolean)
      .join('\n');
  async function copyPlan() {
    try {
      await navigator.clipboard.writeText(text());
      setCopy('done');
    } catch {
      setCopy('manual');
    }
  }
  const c = plan.contact;
  return (
    <section className="visit-plan" data-testid="visit-plan" aria-label={'Visit plan for ' + plan.name}>
      <div className="visit-intro">
        <div className="visit-row">
          <h4>Before the visit</h4>
          <button type="button" onClick={copyPlan}>
            {copy === 'done' ? 'Copied' : 'Copy brief'}
          </button>
        </div>
        <div aria-live="polite">
          {copy === 'manual' && (
            <label>
              Copy the brief from here
              <textarea readOnly value={text()} onFocus={(e) => e.target.select()} rows={5} />
            </label>
          )}
        </div>
        {partial && (
          <p role="status">Some sources are unavailable. Treat missing details as open questions.</p>
        )}
        <p className="visit-contact">
          Ask for <strong>{plan.who}</strong>
        </p>
        {c && (
          <p className="visit-number">
            <a href={'tel:+1' + c.phone}>{c.phone.replace(/(\d{3})(\d{3})(\d{4})/, '($1) $2-$3')}</a>
            {' · '}
            {c.name} · {c.role} · <Citation source={c.source} />
          </p>
        )}
        <p className="visit-label">{plan.start}</p>
        <p className="visit-question">{plan.ask}</p>
        {plan.context && (
          <p className="visit-source">
            {plan.context.text} · <Citation source={plan.context.source} />
          </p>
        )}
        {plan.nextQuestion && (
          <p className="visit-next">
            <strong>Follow up</strong> {plan.nextQuestion}
          </p>
        )}
      </div>
      {hold && <aside className="visit-tasks" aria-label="Ohio appointment review">
        <strong>Medical direction pending verification</strong>
        <p>OhioHealth roster · December 2, 2026 · County FIPS {hold.pair.county}. Keep both records separate.</p>
        {!tasks.some(t => t.question === hold.question) && <p>{hold.question}</p>}
        {counterpart && <p><a href={providerProfileHref(counterpart)} target="_blank" rel="noreferrer">
          Compare {hold.counterpart}</a></p>}
        <a href="https://ohiohealthems.com/medical-command/medical-direction" target="_blank" rel="noreferrer">Review the roster</a>
      </aside>}
      <details className="visit-tasks">
        <summary>Questions for missing records</summary>
        <p>Choose a topic and check what the agency has already documented.</p>
        {Array.from(new Set(evidenceRequests.map(([topic]) => topic))).map(topic =>
          <details key={topic}><summary>{topic}</summary>
            <ul>{evidenceRequests.filter(([label]) => label === topic).map(([, key, question]) =>
              <li key={key}>{question}</li>)}</ul>
          </details>)}
      </details>
      {tasks.length > 0 && (
        <div className="visit-tasks" data-testid="visit-tasks">
          <strong>Questions to verify</strong>
          {tasks.map((t) => (
            <p key={t.task}>
              <b>{t.label}</b> · {t.question}
            </p>
          ))}
        </div>
      )}
      <VisitDecisions plan={plan} checks={history.rows} />
      <div className="visit-topics">
        {plan.topics.map((t) => (
          <details key={t.label}>
            <summary>
              <span>{t.label}</span>
              <small className={t.records.length ? 'visit-reported' : ''}>{t.status === 'Ask' && plan.research.notes.some(n => reviewSection(n)[0] === t.label) ? 'Review history' : t.status}</small>
            </summary>
            {!!t.trails?.length && <div className="visit-item">
              <strong>Order, receipt and deployment</strong>
              <p>Each record shows only the stages its sources document. Verify current use separately.</p>
              {t.trails.map((row,index)=><details key={index}>
                <summary><span>{row.title}</span><small>{row.status}</small></summary>
                <ul>{row.steps.map((step,i)=><li key={i}>
                  <strong>{step.stage} · {step.date}</strong>
                  <p>{step.record}</p>
                  <Citation source={step.source}/>
                </li>)}</ul>
                <p className="visit-ask">{row.ask}</p>
              </details>)}
            </div>}
            {t.records.map((r, i) => (
              <div className="visit-item" key={i}>
                <p>{r.text}</p>
                <Citation source={r.source} />
              </div>
            ))}
            <TopicHistory notes={plan.research.notes} section={t.label}/>
            <p className="visit-ask">{t.ask}</p>
          </details>
        ))}
      </div>
      <VisitResearch key={plan.route} plan={plan} />
      <CheckHistory history={history} />
      <VisitCheck
        key={'check' + plan.route}
        plan={plan}
        refresh={history.refresh}
        sharing={history.status === 'ready'}
      />
      <WeeklyVisits />
      <p className="visit-note">
        Open a topic for the evidence and the next question. Confirm what is in use today. A warranty end or a
        grant does not set a replacement date.
      </p>
    </section>
  );
}
