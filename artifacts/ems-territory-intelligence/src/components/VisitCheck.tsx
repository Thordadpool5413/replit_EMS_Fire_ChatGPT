import {useRef, useState, type FormEvent} from 'react';
import type {VisitPlan} from '../services/providerVisitPlan';
import {checkDay, checkLabels, checkStatuses, clinicalTopic, deviceTopics, identityTopic, prepareVisitCheck, replacementTopic} from '../services/visitCheck';

export function VisitCheck({plan}:{plan:VisitPlan}) {
  return <details className="research-section visit-check" key={plan.route}>
    <summary>Record a field check</summary>
    <CheckForm plan={plan}/>
  </details>;
}

function CheckForm({plan}:{plan:VisitPlan}) {
  const first = plan.topics[0]?.label ?? identityTopic;
  const [topic,setTopic] = useState(first);
  const [status,setStatus] = useState(checkStatuses[0]);
  const [feedback,setFeedback] = useState<{error?:string;message?:string;manual?:string}>({});
  const revision = useRef(0);
  const device = deviceTopics.includes(topic);
  const documentRequired = status === 'Document supplied';
  const today = checkDay();
  function clearFeedback() {
    revision.current++;
    setFeedback({});
  }
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const current = ++revision.current;
    const result = prepareVisitCheck(plan,new FormData(event.currentTarget));
    if ('error' in result) return setFeedback({error:result.error});
    const action = (event.nativeEvent as SubmitEvent).submitter;
    if (action?.getAttribute('value') === 'csv') {
      try {
        const url = URL.createObjectURL(new Blob(['\uFEFF',result.csv],{type:'text/csv;charset=utf-8'}));
        const link = document.createElement('a');
        link.download = 'ATLAS-check-'+plan.route.replace(/[^a-z\d_-]/gi,'-')+'.csv';
        link.href = url;
        setTimeout(()=>URL.revokeObjectURL(url),15000);
        link.click();
        setFeedback({message:'CSV download requested. This check still needs review.'});
      } catch {
        setFeedback({error:'Download unavailable. Use Copy check instead.'});
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(result.text);
      if (current === revision.current) setFeedback({message:'Field check copied for review.'});
    } catch {
      if (current === revision.current) setFeedback({manual:result.text});
    }
  }
  function field(key:keyof typeof checkLabels, hint?:string, required=false) {
    const date = key.endsWith('Date');
    const count = key === 'numerator' || key === 'denominator';
    return <label>{checkLabels[key]}{required?' *':''}
      <input type={date?'date':'text'} name={key} required={required} maxLength={count?16:250}
        max={date && key!=='nextDate' ? today : undefined} inputMode={count?'numeric':undefined} placeholder={hint}/>
    </label>;
  }
  return <form autoComplete="off" onSubmit={submit} onChange={clearFeedback}
    onReset={()=>{clearFeedback();setTopic(first);setStatus(checkStatuses[0]);}}>
    <p className="check-wide"><strong>Public information only.</strong> Omit patient details and personal contact information.
      ATLAS does not save or upload this check or change scores. Copy or export it before leaving.</p>
    <label>Topic
      <select name="topic" value={topic} onChange={e=>setTopic(e.target.value)}>
        {[...plan.topics.map(t=>t.label),identityTopic].map(label=><option key={label}>{label}</option>)}
      </select>
    </label>
    <label>Status
      <select name="status" value={status} onChange={e=>setStatus(e.target.value)}>
        {checkStatuses.map(s=><option key={s}>{s}</option>)}
      </select>
    </label>
    <p className="check-wide check-prompt">{plan.topics.find(t=>t.label===topic)?.ask ?? 'Which official record links the organization to this service and location?'}</p>
    {field('source','Report, page or public link',documentRequired)}
    {field('sourceDate',undefined,documentRequired)}
    <label className="check-wide">Scope and evidence *
      <textarea name="detail" rows={3} maxLength={1200} required placeholder="What does the record cover? What still needs verification?"/>
    </label>
    {topic===clinicalTopic && <>
      <p className="check-wide">Use published aggregate counts only. Include the cohort, period and age group with any counts. Keep pediatric results separate.</p>
      {field('cohort','Eligible cases and outcome')}
      {field('period','Year or date range')}
      <div className="check-wide">{field('age','Published age range or all ages')}</div>
      {field('numerator','Cases meeting the measure')}
      {field('denominator','Eligible cases')}
    </>}
    {device && <>
      <p className="check-wide">Leave unknown dates blank. Keep approval, purchase, delivery and deployment separate.</p>
      {field('manufacturer')}{field('model')}{field('custodian','Organization or role only')}
      {field('purchaseDate')}{field('deliveryDate')}{field('deploymentDate')}
    </>}
    {topic===replacementTopic && <>
      {field('replacementWindow','Documented timing only')}
      {field('replacementSource','Plan title and page')}
    </>}
    {field('nextStep','Record or decision to confirm',true)}
    {field('nextDate',undefined,true)}
    <p className="check-wide">* Required. A supplied document still needs review.</p>
    <div className="check-wide check-actions">
      <button type="submit" value="copy">Copy check</button>
      <button type="submit" value="csv">Export CSV</button>
      <button type="reset">Clear check</button>
    </div>
    {feedback.error && <p className="check-wide" role="alert">{feedback.error}</p>}
    {feedback.message && <p className="check-wide" role="status">{feedback.message}</p>}
    {feedback.manual && <label className="check-wide">Select and copy this check
      <textarea rows={5} readOnly onFocus={e=>e.target.select()} value={feedback.manual}/>
    </label>}
  </form>;
}
