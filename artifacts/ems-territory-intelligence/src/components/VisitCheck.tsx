import { requestedTopic, tasksFor } from '../services/weeklyVisits';
import { publishCheck, utcDay } from '../services/publicChecks';
import { useRef, useState, type FormEvent } from 'react';
import type { VisitPlan } from '../services/providerVisitPlan';
import {
  checkLabels,
  checkStatuses,
  clinicalTopic,
  deviceTopics,
  identityTopic,
  prepareVisitCheck,
  replacementTopic,
} from '../services/visitCheck';

export function VisitCheck({
  plan,
  refresh,
  sharing,
}: {
  plan: VisitPlan;
  refresh: () => void;
  sharing: boolean;
}) {
  const requested = requestedTopic(
    plan.route,
    plan.name,
    typeof window === 'undefined' ? '' : window.location.search,
  );
  const first =
    requested ?? tasksFor(plan.route, plan.name)[0]?.topic ?? plan.topics[0]?.label ?? identityTopic;
  return (
    <details className="research-section visit-check" key={plan.route} open={requested ? true : undefined}>
      <summary>Record a field check</summary>
      <CheckForm plan={plan} refresh={refresh} first={first} sharing={sharing} />
    </details>
  );
}

function CheckForm({
  plan,
  refresh,
  first,
  sharing,
}: {
  plan: VisitPlan;
  refresh: () => void;
  first: string;
  sharing: boolean;
}) {
  const [topic, setTopic] = useState(first);
  const [status, setStatus] = useState(checkStatuses[0]);
  const [feedback, setFeedback] = useState<{ error?: string; message?: string; manual?: string }>({});
  const [busy, setBusy] = useState(false);
  const [consent, consentToPublish] = useState(false);
  const attempt = useRef<{ key: string; id: string } | undefined>(undefined);
  const revision = useRef(0);
  const device = deviceTopics.includes(topic);
  const documentRequired = status === 'Document supplied';
  const today = utcDay();
  function clearFeedback() {
    revision.current++;
    setFeedback({});
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const current = ++revision.current;
    const result = prepareVisitCheck(plan, new FormData(event.currentTarget), today);
    if ('error' in result) return setFeedback({ error: result.error });
    const action = (event.nativeEvent as SubmitEvent).submitter;
    if (action?.getAttribute('value') === 'publish') {
      if (!sharing || !consent || busy) return;
      const key = JSON.stringify(result.fields);
      setBusy(true);
      try {
        if (!attempt.current || attempt.current.key !== key)
          attempt.current = { key, id: crypto.randomUUID() };
        await publishCheck(plan.route, plan.name, result.fields, attempt.current.id);
        refresh();
        if (current === revision.current) {
          setFeedback({ message: 'Published for public review. The factual score is unchanged.' });
          consentToPublish(false);
        }
      } catch (e) {
        if (current === revision.current)
          setFeedback({
            error: e instanceof Error ? e.message : 'Sharing unavailable. Keep a copy of the check.',
          });
      } finally {
        setBusy(false);
      }
      return;
    }
    if (action?.getAttribute('value') === 'csv') {
      try {
        const url = URL.createObjectURL(new Blob(['\uFEFF', result.csv], { type: 'text/csv;charset=utf-8' }));
        const link = document.createElement('a');
        link.download = 'ATLAS-check-' + plan.route.replace(/[^a-z\d_-]/gi, '-') + '.csv';
        link.href = url;
        setTimeout(() => URL.revokeObjectURL(url), 15000);
        link.click();
        setFeedback({ message: 'CSV download requested. This check still needs review.' });
      } catch {
        setFeedback({ error: 'Download unavailable. Use Copy check instead.' });
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(result.text);
      if (current === revision.current) setFeedback({ message: 'Field check copied for review.' });
    } catch {
      if (current === revision.current) setFeedback({ manual: result.text });
    }
  }
  function field(key: keyof typeof checkLabels, hint?: string, required = false) {
    const date = key.endsWith('Date') || key === 'termEnd';
    const count = key === 'numerator' || key === 'denominator';
    return (
      <label>
        {checkLabels[key]}
        {required ? ' *' : ''}
        <input
          type={date ? 'date' : 'text'}
          name={key}
          required={required}
          maxLength={count ? 16 : 250}
          max={date && !['nextDate', 'termEnd', 'reviewDate'].includes(key) ? today : undefined}
          inputMode={count ? 'numeric' : undefined}
          placeholder={hint}
        />
      </label>
    );
  }
  return (
    <form
      autoComplete="off"
      onSubmit={submit}
      onChange={(e) => {
        clearFeedback();
        if (!(e.target instanceof HTMLInputElement && e.target.type === 'checkbox')) consentToPublish(false);
      }}
      onReset={() => {
        clearFeedback();
        consentToPublish(false);
        setTopic(first);
        setStatus(checkStatuses[0]);
      }}
    >
      <p className="check-wide">
        <strong>Public information only.</strong> Omit patient details and personal contact information.
        {sharing
          ? 'Publishing makes this check visible to everyone. Copy and CSV keep a separate copy.'
          : 'Shared checks are unavailable. You can still copy or export your entry.'}
      </p>
      <label>
        Topic
        <select name="topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
          {[...plan.topics.map((t) => t.label), identityTopic].map((label) => (
            <option key={label}>{label}</option>
          ))}
        </select>
      </label>
      <label>
        Status
        <select name="status" value={status} onChange={(e) => setStatus(e.target.value)}>
          {checkStatuses.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <p className="check-wide check-prompt">
        {plan.topics.find((t) => t.label === topic)?.ask ??
          'Which official record links the organization to this service and location?'}
      </p>
      {field('source', 'Report, page or public link', documentRequired)}
      {field('sourceDate', undefined, documentRequired)}
      <label className="check-wide">
        Scope and evidence *
        <textarea
          name="detail"
          rows={3}
          maxLength={1200}
          required
          placeholder="What does the record cover? What still needs verification?"
        />
      </label>
      {topic === 'Medical leadership' && (
        <>
          {field('agreement')}
          {field('effectiveDate')}
          {field('termEnd')}
        </>
      )}
      {topic === clinicalTopic && (
        <>
          <p className="check-wide">
            Use published aggregate counts only. Include the cohort, period and age group with any counts.
            Keep pediatric results separate.
          </p>
          {field('cohort', 'Eligible cases and outcome')}
          {field('period', 'Year or date range')}
          <div className="check-wide">{field('age', 'Published age range or all ages')}</div>
          {field('numerator', 'Cases meeting the measure')}
          {field('denominator', 'Eligible cases')}
        </>
      )}
      {device && (
        <>
          <p className="check-wide">
            Leave unknown dates blank. Keep approval, purchase, delivery and deployment separate.
          </p>
          {field('manufacturer')}
          {field('model')}
          {field('custodian', 'Organization or role only')}
          {field('owner')}
          {field('unit')}
          {field('orderId')}
          {field('receiptId')}
          {field('purchaseDate')}
          {field('deliveryDate')}
          {field('deploymentDate')}
        </>
      )}
      {topic === replacementTopic && (
        <>
          {field('replacementWindow', 'Documented timing only')}
          {field('replacementSource', 'Plan title and page')}
          {field('reviewDate')}
        </>
      )}
      {field('nextStep', 'Record or decision to confirm', true)}
      {field('nextDate', undefined, true)}
      <p className="check-wide">* Required. A supplied document still needs review.</p>
      <div className="check-wide check-actions">
        <button type="submit" value="copy">
          Copy check
        </button>
        <button type="submit" value="csv">
          Export CSV
        </button>
        <button type="reset">Clear check</button>
      </div>
      {sharing && (
        <>
          <label className="check-wide publish-ack">
            <input type="checkbox" checked={consent} onChange={(e) => consentToPublish(e.target.checked)} /> I
            checked this entry for personal information. Anyone can read it once published.
          </label>
          <button
            type="submit"
            className="check-wide publish-check"
            value="publish"
            disabled={!consent || busy}
          >
            {busy ? 'Publishing…' : 'Publish field check'}
          </button>
        </>
      )}
      {feedback.error && (
        <p className="check-wide" role="alert">
          {feedback.error}
        </p>
      )}
      {feedback.message && (
        <p className="check-wide" role="status">
          {feedback.message}
        </p>
      )}
      {feedback.manual && (
        <label className="check-wide">
          Select and copy this check
          <textarea rows={5} readOnly onFocus={(e) => e.target.select()} value={feedback.manual} />
        </label>
      )}
    </form>
  );
}
