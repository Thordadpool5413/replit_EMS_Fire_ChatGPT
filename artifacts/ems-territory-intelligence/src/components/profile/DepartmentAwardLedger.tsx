import { Landmark } from 'lucide-react';
import type { ProviderProfileRef } from '../../navigation/providerProfileUrl';
import { useDepartmentBrief } from './ServiceBrief';
import { ProviderSourceLink } from './ProviderEquipmentFunding';

export function DepartmentAwardLedger({
  record,
  coverage = false,
}: {
  record: ProviderProfileRef;
  coverage?: boolean;
}) {
  const { data } = useDepartmentBrief(record);
  // Reviewed state EMS events are rendered once by the shared funding timeline.
  const awards = data?.awards.filter(award => !award.identityReview) ?? [];
  if (!data?.awardCoverage || (!coverage && !awards.length)) return null;
  const edition = data.awardCoverage;
  return (
    <section className="pr-panel">
      <h2 className="pr-icon-heading">
        <Landmark size={20} />
        Public awards naming this department
      </h2>
      <p>
        {awards.length.toLocaleString()} federal / Texas matched records · Federal sources checked {edition.checked}
      </p>
      {coverage && (
        <p className="pr-muted">
          State source coverage · {edition.grantRows.toLocaleString()} firefighter grant records since FY
          2020 and {edition.contractRows.toLocaleString()} federal AED procurement records in the retained
          USAspending search ({edition.contractCoverage}). Matches require a unique department recipient in
          the state.
          {edition.stateGrantRows ? ` Texas HB 2604 also contributed ${edition.stateGrantRows.toLocaleString()} approval rows, matched by department and county.` : null}
        </p>
      )}
      {coverage && data.publicAssistanceCoverage && data.publicAssistanceCoverage.sourceRows > 0 && <p className="pr-muted">
        FEMA Public Assistance category E · {data.publicAssistanceCoverage.eligibleAndObligatedRows.toLocaleString()} eligible, obligated project-version rows in this state · {data.publicAssistanceCoverage.attachedRows.toLocaleString()} attached through exact unique same-state provider names · {data.publicAssistanceCoverage.ambiguousRows.toLocaleString()} ambiguous · {data.publicAssistanceCoverage.unmatchedRows.toLocaleString()} unmatched. FEMA’s applicant county is not the provider’s service area. Project versions are separate federal-share obligations, not cumulative expenditure or current equipment inventory.
      </p>}
      {coverage && data.stateEmsCoverage && data.stateEmsCoverage.rows > 0 && <p className="pr-muted">
        Public state EMS awards · {data.stateEmsCoverage.rows} source rows in this state ·{' '}
        {data.stateEmsCoverage.attached} explicitly reviewed row links ·{' '}
        {data.stateEmsCoverage.reviewCandidates} unlinked review candidates. Recipient names alone do not attach awards.
        Reviewed awards appear in Equipment &amp; funding and Grants; source rows do not establish expenditures or delivered equipment.
      </p>}
      {!!awards.length && (
        <ol className="pr-source-grid">
          {awards.map((a) => (
            <li className="pr-source-tile" key={a.source.url + a.source.label}>
              <strong>
                {a.amount == null
                  ? 'Amount unreported'
                  : a.amount.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}
              </strong>
              <h3>{a.title}</h3>
              <p>{a.status} · {a.basis}</p>
              <ProviderSourceLink source={a.source} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
