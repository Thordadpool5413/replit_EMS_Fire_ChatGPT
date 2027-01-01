import React, { useState } from 'react';
import type { discoveryLibrary } from '../../data/discoveryLibrary';

const nextQuestions = {
  Chief: 'Which decision should we bring back to your leadership team?',
  'Training captain': 'How would you check that crews on every shift are ready?',
  'Frontline medic': 'Can you walk me through the last time that came up on shift?',
  'Fleet manager': 'Which vehicle would you want to check first, and why?',
  'Medical director': 'What evidence would you want to review before changing a protocol?',
  'Purchasing officer': 'Which approval or budget date would set the pace for a decision?',
};
export type PracticeRole = keyof typeof nextQuestions;
export const practiceRoles = Object.keys(nextQuestions) as PracticeRole[];

type Props = {
  role: PracticeRole;
  scenario: typeof discoveryLibrary[number];
  source?: {label:string; date:string};
};

export function DiscoveryPractice({role,scenario,source}:Props) {
  const [, ,objection,more,empathy]=scenario;
  const [draft,setDraft]=useState('');
  const [review,setReview]=useState(false);
  return <section className="discovery-fold space-y-3" aria-label="Guided practice">
    <h4>Guided practice</h4>
    <p>Fictional reply from the {role.toLowerCase()} · “{objection}”</p>
    {source&&<p className="break-words">You selected {source.label} · {source.date}. What would you ask to check whether it still applies here?</p>}
    <label className="block">Your reply
      <textarea className="block w-full" autoComplete="off" maxLength={2500} value={draft}
        placeholder="Acknowledge the concern and ask one open question."
        onChange={event=>setDraft(event.target.value)}/>
    </label>
    <p className="text-sm">Your draft stays on this page. Changing the topic or stakeholder clears it.</p>
    <button type="button" className="workspace-button" aria-expanded={review}
      onClick={()=>setReview(!review)}>{review?'Hide examples':'Compare sample replies'}</button>
    {review&&<div className="discovery-transcript space-y-2">
      <p><strong>Explore the concern</strong> · {more}</p>
      <p><strong>Reflect it back</strong> · {empathy}</p>
      <p><strong>Follow up with the {role.toLowerCase()}</strong> · {nextQuestions[role]}</p>
      <label className="block"><input type="checkbox"/> I acknowledged the concern in their words.</label>
      <label className="block"><input type="checkbox"/> I asked one open question and left room for an answer.</label>
      <button type="button" className="workspace-button" onClick={()=>{setDraft('');setReview(false);}}>Try again</button>
    </div>}
  </section>;
}
