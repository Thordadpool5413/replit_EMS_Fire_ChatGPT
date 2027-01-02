import {reviewGroups} from '../services/visitEvidence';
import { useState } from 'react';
import {
  accountNotes,
  ohioSourceNotes,
  ohioGrantPage,
  strokeIndex,
  reviewLinks,
  researchDirectory,
  remainingReviews, municipalReferences, municipalMatch,
  type AccountNote,
} from '../services/accountResearch';
import { ohioRosterReview, ohioComparisonRoute } from '../services/clinicalOhioReview';
import { parseProviderProfileRef, providerProfileHref } from '../navigation/providerProfileUrl';
import type { VisitPlan } from '../services/providerVisitPlan';
import { professionalSource } from '../services/professionalContacts';

const holds = researchDirectory.filter((r) => {
  const ref = parseProviderProfileRef(r.route);
  return ref && ohioRosterReview(ref).length;
});
const queues = [
  { label: 'Leadership conflicts in Ohio', records: holds },
  { label: 'Original follow-up list', records: reviewLinks },
  { label: 'Research and CRM profiles', records: researchDirectory },
  { label: 'Unassigned CRM and purchase records', records: remainingReviews },
  { label: 'Ohio state directory and awards', records: ohioSourceNotes() },
  { label: "Municipal references · original rows", records: municipalReferences },
];
function ProfileLink({ route, title }: { route: string; title: string }) {
  const ref = parseProviderProfileRef(route);
  return ref ? (
    <a href={providerProfileHref(ref)} target="_blank" rel="noreferrer">
      {title}
    </a>
  ) : (
    <span>{title}</span>
  );
}
function Note({ note: n }: { note: AccountNote }) {
  const url = professionalSource(n.url);
  const city = municipalMatch(n);
  return (
    <li>
      <small>
        {n.label} · {n.account}
      </small>
      <p>{n.detail}</p>
      {city && <p>Municipal source matched to <ProfileLink route={city.route} title={city.name}/>. Count each source once across stations. Unit assignments remain open.</p>}
      <p className="research-limit">{n.action}</p>
      {url ? (
        <a href={url} target="_blank" rel="noreferrer">
          {n.ref}
        </a>
      ) : (
        <small>{n.ref}</small>
      )}
    </li>
  );
}
const toText = (n: AccountNote) => [n.account, n.detail, n.ref, n.label].join(' ');
function Directory() {
  const [group, choose] = useState(0);
  const [query, search] = useState('');
  const [limit, show] = useState(20);
  const term = query.trim().toLowerCase();
  const matches = queues[group].records.filter(
    (r) =>
      !term ||
      ('route' in r ? [r.route, r.name, ...accountNotes(r.route, r.name).map(toText)].join(' ') : toText(r))
        .toLowerCase()
        .includes(term),
  );
  return (
    <div className="research-body">
      <label>
        Review list
        <select
          value={group}
          onChange={(e) => {
            choose(Number(e.currentTarget.value));
            search('');
            show(20);
          }}
        >
          {queues.map((q, i) => (
            <option key={q.label} value={i}>
              {q.label} ({q.records.length})
            </option>
          ))}
        </select>
      </label>
      <label>
        Find an account or CRM record
        <input
          type="search"
          value={query}
          placeholder="Name, profile ID or CRM model"
          onChange={(e) => {
            search(e.currentTarget.value);
            show(20);
          }}
        />
      </label>
      <p role="status">
        {matches.length.toLocaleString('en-US')} results ·{' '}
        {group === 4 ? (
          <>
            Source entries only ·{' '}
            <a href={ohioGrantPage} target="_blank" rel="noreferrer">
              Grant awards
            </a>{' '}
            ·{' '}
            <a href={strokeIndex} target="_blank" rel="noreferrer">
              Stroke submissions
            </a>
          </>
        ) : group === 3 ? (
          'No confirmed profile. Compare the original record and agency identifier.'
        ) : (
          'Profiles open in a new tab. A review entry does not confirm an identity.'
        )}
      </p>
      <ul className="research-list">
        {matches.slice(0, limit).map((r, i) =>
          'route' in r ? (
            <li key={r.route}>
              <ProfileLink route={r.route} title={r.name} />
              <small>{r.route}</small>
            </li>
          ) : (
            <Note key={i} note={r} />
          ),
        )}
      </ul>
      {limit < matches.length && (
        <button type="button" onClick={() => show(limit + 20)}>
          Show more
        </button>
      )}
    </div>
  );
}

export function TopicHistory({notes,section}:{notes:AccountNote[];section:string}) {
  const groups=reviewGroups(notes,section);
  if (!groups.length) return null;
  return <div className="research-body">
    {groups.map(([heading,items])=><details key={heading}>
      <summary>{heading} ({items.length})</summary>
      <p>Review the source and agency match. These records also appear in account notes. Keep each period and population separate.</p>
      <ul className="research-list">{items.map((note,i)=><Note key={i} note={note}/>)}</ul>
    </details>)}
  </div>;
}

export function VisitResearch({ plan }: { plan: VisitPlan }) {
  const { follow, notes, readings } = plan.research;
  const [open, setOpen] = useState(false);
  const ref = parseProviderProfileRef(plan.route);
  const comparison = follow?.compare || (ref && ohioComparisonRoute(ref));
  const context = readings.filter((x) => x.topic === 6);
  return (
    <>
      {(follow || comparison || context.length > 0 || plan.operational.length > 0) && (
        <div className="research-context">
          <h5>
            {comparison
              ? 'Check the agency identity'
              : follow
                ? 'Account follow-up'
                : 'Service and operations'}
          </h5>
          {follow?.crmRow && (
            <p>
              Ohio CRM row {follow.crmRow} · Confirm the account name and service identifier before using this
              history.
            </p>
          )}
          {comparison && (
            <p>
              <ProfileLink route={comparison} title={'Compare ' + comparison} /> · Separate profile. Ask for
              the credential connecting these records before combining evidence.
            </p>
          )}
          {follow && !follow.compare && !context.length && !plan.operational.length && (
            <p>
              Request the dated operating credential and service location before attributing crew or equipment
              details.
            </p>
          )}
          {context.map((r, i) => (
            <p key={i}>
              <strong>{r.finding}</strong> {r.scope}{' '}
              <a href={r.source.url} target="_blank" rel="noreferrer">
                {r.source.label} · {r.source.date}
              </a>
            </p>
          ))}
          {plan.operational.map((r, i) => (
            <p key={i}>
              {r.text}{' '}
              <a href={r.source.url} target="_blank" rel="noreferrer">
                {r.source.label} · {r.source.date}
              </a>
            </p>
          ))}
        </div>
      )}
      {!!notes.length && (
        <details data-testid="account-notes" className="research-section">
          <summary>
            <span>CRM and account notes</span>
            <small>{notes.length} to review</small>
          </summary>
          <div className="research-body">
            <p>
              Check the agency, date and source before use. Records may describe the same equipment. No
              ownership, deployment or current outcome is assumed.
            </p>
            <ul className="research-list">
              {notes.map((n, i) => (
                <Note key={i} note={n} />
              ))}
            </ul>
          </div>
        </details>
      )}
      <details
        data-testid="research-directory"
        className="research-section"
        onToggle={(e) => setOpen(e.currentTarget.open)}
      >
        <summary>
          <span>Find other accounts and notes</span>
        </summary>
        {open && <Directory />}
      </details>
    </>
  );
}
