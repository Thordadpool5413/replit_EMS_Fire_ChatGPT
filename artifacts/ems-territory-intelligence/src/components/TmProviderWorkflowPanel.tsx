import type { Agency } from '../types';
import { reviewSummary, savedReferences, fieldLabels, TM_PROFILE_FIELDS, outcomeMeasures } from '../services/tmFieldwork';
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Form } from '@/components/ui/form';
import {
  CalendarClock,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  ClipboardCheck,
  FileClock,
  FileText,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  outcomeRate,
  stableTmSnapshot,
  validateTmProfile,
} from '../services/tmProfile';
import type {
  TmAgreementRecord,
  TmEquipmentRecord,
  TmGrantRecipientReview,
  TmLeaderRecord,
  TmOutcomeRecord,
  TmProfileData,
  TmProfileEvent,
  TmProfileField,
  TmProfilePanelProps,
  TmProfileReviewAction,
  TmReviewAction,
  TmSourceRef,
  TmStaffingRecord,
} from '../services/tmProfile';
import './TmProviderWorkflowPanel.css';

const profileSchema = z.custom<TmProfileData>(
  (value) => validateTmProfile(value).length === 0,
  { message: 'Review the marked fields and complete required source details.' },
);

type ReviewDraft = { action: TmReviewAction | ''; note: string };
type ReviewDrafts = Record<TmProfileField, ReviewDraft>;
type ScopePart = { sourceName?: string; sourceDate?: string; sourcePeriod?: string; sourceRecordId?: string; effectiveFrom?: string; effectiveTo?: string; periodStart?: string; periodEnd?: string };

const fieldTitles: Record<TmProfileField, string> = {
  operator: 'Operator / status',
  agreements: 'Agreements',
  staffing: 'Aggregate staffing',
  leaders: 'Leadership',
  grantRecipients: 'Grant recipients',
  equipment: 'Equipment',
  outcomes: 'Aggregate outcomes',
};

const freshReviews = (): ReviewDrafts => ({
  operator: { action: '', note: '' },
  agreements: { action: '', note: '' },
  staffing: { action: '', note: '' },
  leaders: { action: '', note: '' },
  grantRecipients: { action: '', note: '' },
  equipment: { action: '', note: '' },
  outcomes: { action: '', note: '' },
});

const blankSource = (): TmSourceRef => ({ sourceName: '', sourceDate: '' });
const newId = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `local-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

function cloneProfile(profile: TmProfileData): TmProfileData {
  return {
    operator: profile.operator ? { ...profile.operator, source: { ...profile.operator.source } } : null,
    agreements: profile.agreements.map((row) => ({ ...row, source: { ...row.source } })),
    staffing: profile.staffing.map((row) => ({ ...row, source: { ...row.source } })),
    leaders: profile.leaders.map((row) => ({ ...row, source: { ...row.source } })),
    grantRecipients: profile.grantRecipients.map((row) => ({ ...row, source: { ...row.source } })),
    equipment: profile.equipment.map((row) => ({ ...row, source: { ...row.source } })),
    outcomes: profile.outcomes.map((row) => ({ ...row, source: { ...row.source } })),
  };
}

function optionalValue(value: string): string | undefined {
  return value.trim() ? value : undefined;
}

function parseSnapshot(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return undefined;
  }
}

function formatSnapshot(value: string): string {
  const parsed = parseSnapshot(value);
  if (parsed === undefined) return 'Snapshot unavailable';
  return JSON.stringify(parsed, null, 2) ?? 'Snapshot unavailable';
}

function historyScope(event: TmProfileEvent): string[] {
  const parts: string[] = [];
  const seen = new Set<string>();
  const allowed = new Set([
    'sourceName', 'sourceDate', 'sourcePeriod', 'sourceRecordId',
    'effectiveFrom', 'effectiveTo', 'periodStart', 'periodEnd',
  ]);
  const walk = (value: unknown, depth: number) => {
    if (depth > 8 || value == null) return;
    if (Array.isArray(value)) {
      value.slice(0, 60).forEach((entry) => walk(entry, depth + 1));
      return;
    }
    if (typeof value !== 'object') return;
    const record = value as Record<string, unknown>;
    const picked: ScopePart = {};
    for (const key of allowed) {
      if (typeof record[key] === 'string' && record[key]) {
        picked[key as keyof ScopePart] = record[key] as string;
      }
    }
    if (Object.keys(picked).length) {
      const source = [picked.sourceName, picked.sourcePeriod, picked.sourceDate, picked.sourceRecordId]
        .filter(Boolean).join(' · ');
      const effective = [
        picked.effectiveFrom ? `effective ${picked.effectiveFrom}` : '',
        picked.effectiveTo ? `through ${picked.effectiveTo}` : '',
        picked.periodStart && picked.periodEnd ? `period ${picked.periodStart}–${picked.periodEnd}` : '',
      ].filter(Boolean).join(' · ');
      const label = [source, effective].filter(Boolean).join(' — ');
      if (label && !seen.has(label)) {
        seen.add(label);
        parts.push(label);
      }
    }
    Object.values(record).forEach((child) => walk(child, depth + 1));
  };
  walk(parseSnapshot(event.sourceSnapshot), 0);
  walk(parseSnapshot(event.valueSnapshot), 0);
  return parts.slice(0, 8);
}

const formatDateTime = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
};

const requiredFieldStatus = (profile: TmProfileData, field: TmProfileField) => {
  const value = profile[field];
  const rows: Array<{ source?: TmSourceRef }> = field === 'operator'
    ? (value ? [value as NonNullable<TmProfileData['operator']>] : [])
    : value as Array<{ source?: TmSourceRef }>;
  if (!rows || rows.length === 0) return 'No saved values';
  const incompleteSource = rows.some((row) => !row.source?.sourceName?.trim() || !row.source?.sourceDate?.trim());
  if (incompleteSource) return 'Source details incomplete';
  return 'Saved record';
};

const Field = ({
  label,
  children,
  hint,
  className = '',
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  className?: string;
}) => (
  <label className={`tmwp__field ${className}`}>
    <span>{label}</span>
    {children}
    {hint && <small>{hint}</small>}
  </label>
);

const SourceFields = ({
  source,
  onChange,
  idPrefix,
}: {
  source: TmSourceRef;
  onChange: (source: TmSourceRef) => void;
  idPrefix: string;
}) => {
  const update = (key: keyof TmSourceRef, value: string) => {
    if (key === 'sourceName' || key === 'sourceDate') {
      onChange({ ...source, [key]: value });
    } else {
      onChange({ ...source, [key]: optionalValue(value) });
    }
  };
  return (
    <fieldset className="tmwp__source">
      <legend><FileText size={13} /> Retained source / method</legend>
      <div className="tmwp__source-grid">
        <Field label="Source name">
          <input value={source.sourceName ?? ''} onChange={(event) => update('sourceName', event.target.value)} data-testid={`input-${idPrefix}-source-name`} placeholder="Name of retained source" />
        </Field>
        <Field label="Source date">
          <input type="date" value={source.sourceDate ?? ''} onChange={(event) => update('sourceDate', event.target.value)} data-testid={`input-${idPrefix}-source-date`} />
        </Field>
        <Field label="Reporting period / method">
          <input value={source.sourcePeriod ?? ''} onChange={(event) => update('sourcePeriod', event.target.value)} data-testid={`input-${idPrefix}-source-period`} placeholder="If stated by source" />
        </Field>
        <Field label="Source record ID">
          <input value={source.sourceRecordId ?? ''} onChange={(event) => update('sourceRecordId', event.target.value)} data-testid={`input-${idPrefix}-source-record-id`} placeholder="Optional retained identifier" />
        </Field>
        <Field label="Source URL" className="tmwp__source-url">
          <input type="url" value={source.sourceUrl ?? ''} onChange={(event) => update('sourceUrl', event.target.value)} data-testid={`input-${idPrefix}-source-url`} placeholder="https://" />
        </Field>
      </div>
    </fieldset>
  );
};

export const TmProviderWorkflowPanel = ({
  account, profile,
  events,
  role,
  isSaving,
  error,
  onSave,
  onScheduleFollowUp,
}: TmProfilePanelProps & {account:Agency}) => {
  const references=useMemo(()=>savedReferences(account),[account]);
  const [isOpen, setIsOpen] = useState(true);
  const [reviewDrafts, setReviewDrafts] = useState<ReviewDrafts>(freshReviews);
  const [reviewErrors, setReviewErrors] = useState<Partial<Record<TmProfileField, string>>>({});
  const [submitError, setSubmitError] = useState('');
  const profileSnapshot = stableTmSnapshot(profile);
  const form = useForm<TmProfileData>({
    resolver: zodResolver(profileSchema),
    defaultValues: cloneProfile(profile),
    mode: 'onSubmit',
  });
  const values = form.watch();

  useEffect(() => {
    if (!isOpen) return;
    form.reset(cloneProfile(profile));
    setReviewDrafts(freshReviews());
    setReviewErrors({});
    setSubmitError('');
  }, [form.reset, isOpen, profileSnapshot]);

  const sortedEvents = useMemo(
    () => [...events].sort((a, b) => b.revision - a.revision || b.verifiedAt.localeCompare(a.verifiedAt)),
    [events],
  );
  const latestByField = useMemo(() => {
    const latest = new Map<TmProfileField, TmProfileEvent>();
    sortedEvents.forEach((event) => {
      if (!latest.has(event.field)) latest.set(event.field, event);
    });
    return latest;
  }, [sortedEvents]);
  const hasAnyValues = Object.values(profile).some((field) => Array.isArray(field) ? field.length > 0 : field != null);
  const editorLocked = role !== 'editor' || isSaving;

  const updateReviews = (field: TmProfileField, patch: Partial<ReviewDraft>) => {
    setReviewDrafts((current) => ({ ...current, [field]: { ...current[field], ...patch } }));
    setReviewErrors((current) => ({ ...current, [field]: undefined }));
  };

  const setFieldValue = <K extends keyof TmProfileData>(field: K, value: TmProfileData[K]) => {
    form.setValue(field as never, value as never, { shouldDirty: true, shouldValidate: false });
  };

  const updateAgreement = (id: string, patch: Partial<TmAgreementRecord>) =>
    setFieldValue('agreements', values.agreements.map((row) => row.id === id ? { ...row, ...patch } : row));
  const updateStaffing = (id: string, patch: Partial<TmStaffingRecord>) =>
    setFieldValue('staffing', values.staffing.map((row) => row.id === id ? { ...row, ...patch } : row));
  const updateLeader = (id: string, patch: Partial<TmLeaderRecord>) =>
    setFieldValue('leaders', values.leaders.map((row) => row.id === id ? { ...row, ...patch } : row));
  const updateGrant = (id: string, patch: Partial<TmGrantRecipientReview>) =>
    setFieldValue('grantRecipients', values.grantRecipients.map((row) => row.id === id ? { ...row, ...patch } : row));
  const updateEquipment = (id: string, patch: Partial<TmEquipmentRecord>) =>
    setFieldValue('equipment', values.equipment.map((row) => row.id === id ? { ...row, ...patch } : row));
  const updateOutcome = (id: string, patch: Partial<TmOutcomeRecord>) =>
    setFieldValue('outcomes', values.outcomes.map((row) => row.id === id ? { ...row, ...patch } : row));

  const removeAgreement = (id: string) => setFieldValue('agreements', values.agreements.filter((row) => row.id !== id));
  const removeStaffing = (id: string) => setFieldValue('staffing', values.staffing.filter((row) => row.id !== id));
  const removeLeader = (id: string) => setFieldValue('leaders', values.leaders.filter((row) => row.id !== id));
  const removeGrant = (id: string) => setFieldValue('grantRecipients', values.grantRecipients.filter((row) => row.id !== id));
  const removeEquipment = (id: string) => setFieldValue('equipment', values.equipment.filter((row) => row.id !== id));
  const removeOutcome = (id: string) => setFieldValue('outcomes', values.outcomes.filter((row) => row.id !== id));

  const addAgreement = () => setFieldValue('agreements', [...values.agreements, {
    id: newId(), name: '', status: 'unknown', source: blankSource(),
  }]);
  const addStaffing = () => setFieldValue('staffing', [...values.staffing, {
    id: newId(), category: 'other', count: Number.NaN, periodStart: '', periodEnd: '', source: blankSource(),
  }]);
  const addLeader = (roleValue: TmLeaderRecord['role']) => setFieldValue('leaders', [...values.leaders, {
    id: newId(), role: roleValue, name: '', source: blankSource(),
  }]);
  const addGrant = () => setFieldValue('grantRecipients', [...values.grantRecipients, {
    id: newId(), sourceRecordId: '', recipientName: '', disposition: 'pending', note: '', source: blankSource(),
  }]);
  const addEquipment = () => setFieldValue('equipment', [...values.equipment, {
    id: newId(), model: '', quantity: null, ownership: 'unknown', deployment: 'unknown',
    replacementDateStatus: 'unknown', source: blankSource(),
  }]);
  const addOutcome = () => setFieldValue('outcomes', [...values.outcomes, {
    id: newId(), measure: '', cohort: '', periodStart: '', periodEnd: '',
    numerator: Number.NaN, denominator: Number.NaN, source: blankSource(),
  }]);

  const handleSubmit = form.handleSubmit(async (data) => {
    const nextErrors: Partial<Record<TmProfileField, string>> = {};
    const actions: TmProfileReviewAction[] = [];
    (Object.keys(reviewDrafts) as TmProfileField[]).forEach((field) => {
      const draft = reviewDrafts[field];
      if (!draft.action) return;
      if (!draft.note.trim()) {
        nextErrors[field] = 'Add a source / method note before recording this review.';
        return;
      }
      actions.push({ field, action: draft.action, note: draft.note.trim() });
    });
    setReviewErrors(nextErrors);
    setSubmitError('');
    if (Object.keys(nextErrors).length > 0) {
      setSubmitError('Complete the required review notes before saving.');
      return;
    }
    if (stableTmSnapshot(data) === profileSnapshot && actions.length === 0) {
      setSubmitError('There are no profile changes or review actions to save.');
      return;
    }
    try {
      await onSave(cloneProfile(data), actions);
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      setSubmitError(message.includes('changed on another device')
        ? 'Another editor saved this profile first. Refresh the profile before trying again; your unsent edits remain available.'
        : 'The profile could not be saved. Your unsent edits remain available; retry when connected.');
    }
  }, () => {
    const validation = validateTmProfile(values);
    setSubmitError(validation.length
      ? validation.join(' ')
      : 'Check the required profile fields and source details before saving.');
  });

  const sourcePatch = (source: TmSourceRef, callback: (source: TmSourceRef) => void) => (next: TmSourceRef) => callback(next);

  return (
    <section className="tmwp" data-testid="panel-tm-saved-provider-workflow">
      <button
        className="tmwp__toggle"
        type="button"
        aria-expanded={isOpen}
        aria-controls="tmwp-panel-content"
        onClick={() => setIsOpen((open) => !open)}
        data-testid="button-toggle-saved-profile-panel"
      >
        <span className="tmwp__toggle-icon"><ClipboardCheck size={17} /></span>
        <span className="tmwp__toggle-copy">
          <strong>Saved territory profile</strong>
          <small>Private workspace values, retained sources, review history</small>
        </span>
        {isOpen ? <ChevronDown size={17} /> : <ChevronRight size={17} />}
      </button>

      {isOpen && (
        <div className="tmwp__content" id="tmwp-panel-content">
          <div className="tmwp__privacy-note" data-testid="status-private-profile-boundary">
            <ShieldCheck size={16} />
            <p>Private saved-profile workspace. This panel is not public directory content. Use business and aggregate information only; do not enter patient-level information.</p>
          </div>

          <details className="rounded-xl border p-3" open>
            <summary className="font-semibold">What to check next</summary>
            <p>Based on saved values. Review the source and dates before confirming. Use the provider field checks for site, finance and service details.</p>
            {TM_PROFILE_FIELDS.map(field=>{
              const {gaps,complete,confirmed,checks}=reviewSummary(account,field);
              return <div key={field} className="my-2 border-t pt-2">
                <strong>{fieldLabels[field]} · {confirmed}/{checks.length} confirmed</strong>
                <p>{gaps.length?gaps.join(' · '):complete?'Reviewed saved values':'Review the saved source'}</p>
              </div>;
            })}
            {references.length>0&&<details><summary>Review {references.length} saved source references</summary>
              <p>Use each reference to investigate its original scope. A source link alone gives no confirmation credit.</p>
              {references.map((r,i)=><div key={i} className="my-2 break-words border-t pt-2">
                <strong>{r.category?fieldLabels[r.category]:'Other retained evidence'} · {r.key}</strong>
                <p>{r.name} · {r.period} · {r.id}</p>
              </div>)}
            </details>}
          </details>
          {error && <div className="tmwp__alert" role="alert" data-testid="status-profile-error"><CircleAlert size={16} />{error}</div>}
          {submitError && <div className="tmwp__alert" role="alert" data-testid="status-profile-validation-error"><CircleAlert size={16} />{submitError}</div>}
          {isSaving && (
            <div className="tmwp__saving" role="status" aria-live="polite" data-testid="status-profile-saving">
              <span className="tmwp__saving-mark" aria-hidden="true" /> Saving saved-profile changes…
            </div>
          )}
          {!hasAnyValues && (
            <div className="tmwp__partial" data-testid="status-profile-empty">
              <FileText size={15} />
              <span>No saved values are available yet. Add only source-supported information; empty fields do not mean a provider has none.</span>
            </div>
          )}

          <Form {...form}>
            <form className="tmwp__form" onSubmit={handleSubmit} noValidate>
              <fieldset disabled={editorLocked}>
                <div className="tmwp__sections">
                  <section className="tmwp__category" aria-labelledby="tmwp-title-operator">
                    <CategoryHeading
                      field="operator"
                      title="Operator and service status"
                      status={requiredFieldStatus(profile, 'operator')}
                      event={latestByField.get('operator')}
                      isCurrent={latestByField.get('operator')?.valueSnapshot === stableTmSnapshot(profile.operator)}
                      onSchedule={onScheduleFollowUp}
                      disabled={editorLocked}
                    />
                    {values.operator ? (
                      <div className="tmwp__record">
                        <div className="tmwp__fields tmwp__fields--three">
                          <Field label="Current operator name">
                            <input value={values.operator.name} onChange={(event) => setFieldValue('operator', { ...values.operator!, name: event.target.value })} data-testid="input-operator-name" />
                          </Field>
                          <Field label="Operating status">
                            <select value={values.operator.status} onChange={(event) => setFieldValue('operator', { ...values.operator!, status: event.target.value as typeof values.operator.status })} data-testid="select-operator-status">
                              <option value="active">Active</option><option value="inactive">Inactive</option><option value="unknown">Unknown</option>
                            </select>
                          </Field>
                          <DatePair
                            startLabel="Effective from"
                            endLabel="Effective to"
                            start={values.operator.effectiveFrom ?? ''}
                            end={values.operator.effectiveTo ?? ''}
                            onStart={(effectiveFrom) => setFieldValue('operator', { ...values.operator!, effectiveFrom: optionalValue(effectiveFrom) })}
                            onEnd={(effectiveTo) => setFieldValue('operator', { ...values.operator!, effectiveTo: optionalValue(effectiveTo) })}
                            prefix="operator"
                          />
                        </div>
                        <SourceFields
                          source={values.operator.source}
                          onChange={(source) => setFieldValue('operator', { ...values.operator!, source })}
                          idPrefix="operator"
                        />
                      </div>
                    ) : (
                      <div className="tmwp__no-record">
                        <span>No operator value saved.</span>
                        <button type="button" onClick={() => setFieldValue('operator', { name: '', status: 'unknown', source: blankSource() })} data-testid="button-add-operator-record"><Plus size={14} />Add operator record</button>
                      </div>
                    )}
                    <ReviewControls field="operator" state={reviewDrafts.operator} error={reviewErrors.operator} onChange={(patch) => updateReviews('operator', patch)} />
                  </section>

                  <section className="tmwp__category" aria-labelledby="tmwp-title-agreements">
                    <CategoryHeading field="agreements" title="Agreements" status={requiredFieldStatus(profile, 'agreements')} event={latestByField.get('agreements')} isCurrent={latestByField.get('agreements')?.valueSnapshot === stableTmSnapshot(profile.agreements)} onSchedule={onScheduleFollowUp} disabled={editorLocked} />
                    <div className="tmwp__record-list">
                      {values.agreements.map((row, index) => (
                        <div className="tmwp__record" key={row.id} data-testid={`card-agreement-${row.id}`}>
                          <RecordTop title={`Agreement ${index + 1}`} onRemove={() => removeAgreement(row.id)} testId={`button-remove-agreement-${row.id}`} />
                          <div className="tmwp__fields tmwp__fields--three">
                            <Field label="Agreement name"><input value={row.name} onChange={(event) => updateAgreement(row.id, { name: event.target.value })} data-testid={`input-agreement-${row.id}-name`} /></Field>
                            <Field label="Agreement status">
                              <select value={row.status} onChange={(event) => updateAgreement(row.id, { status: event.target.value as TmAgreementRecord['status'] })} data-testid={`select-agreement-${row.id}-status`}>
                                <option value="active">Active</option><option value="expired">Expired</option><option value="pending">Pending</option><option value="unknown">Unknown</option>
                              </select>
                            </Field>
                            <DatePair startLabel="Effective from" endLabel="Effective to" start={row.effectiveFrom ?? ''} end={row.effectiveTo ?? ''} onStart={(value) => updateAgreement(row.id, { effectiveFrom: optionalValue(value) })} onEnd={(value) => updateAgreement(row.id, { effectiveTo: optionalValue(value) })} prefix={`agreement-${row.id}`} />
                          </div>
                          <SourceFields source={row.source} onChange={sourcePatch(row.source, (source) => updateAgreement(row.id, { source }))} idPrefix={`agreement-${row.id}`} />
                        </div>
                      ))}
                    </div>
                    <AddButton label="Add agreement" onClick={addAgreement} testId="button-add-agreement" />
                    <ReviewControls field="agreements" state={reviewDrafts.agreements} error={reviewErrors.agreements} onChange={(patch) => updateReviews('agreements', patch)} />
                  </section>

                  <section className="tmwp__category" aria-labelledby="tmwp-title-staffing">
                    <CategoryHeading field="staffing" title="Aggregate staffing" status={requiredFieldStatus(profile, 'staffing')} event={latestByField.get('staffing')} isCurrent={latestByField.get('staffing')?.valueSnapshot === stableTmSnapshot(profile.staffing)} onSchedule={onScheduleFollowUp} disabled={editorLocked} />
                    <p className="tmwp__section-note">Counts are aggregate by category and reporting period. Blank counts remain incomplete; they are not treated as zero.</p>
                    <div className="tmwp__record-list">
                      {values.staffing.map((row, index) => (
                        <div className="tmwp__record" key={row.id} data-testid={`card-staffing-${row.id}`}>
                          <RecordTop title={`Staffing period ${index + 1}`} onRemove={() => removeStaffing(row.id)} testId={`button-remove-staffing-${row.id}`} />
                          <div className="tmwp__fields tmwp__fields--three">
                            <Field label="Staffing category">
                              <select value={row.category} onChange={(event) => updateStaffing(row.id, { category: event.target.value as TmStaffingRecord['category'] })} data-testid={`select-staffing-${row.id}-category`}>
                                <option value="EMS personnel">EMS personnel</option><option value="fire personnel">Fire personnel</option><option value="other">Other</option>
                              </select>
                            </Field>
                            <Field label="Aggregate count" hint="Enter a whole number of personnel.">
                              <input type="number" min="0" step="1" value={Number.isSafeInteger(row.count) ? row.count : ''} onChange={(event) => updateStaffing(row.id, { count: event.target.value === '' ? Number.NaN : Number(event.target.value) })} data-testid={`input-staffing-${row.id}-count`} />
                            </Field>
                            <DatePair startLabel="Period start" endLabel="Period end" start={row.periodStart} end={row.periodEnd} onStart={(periodStart) => updateStaffing(row.id, { periodStart })} onEnd={(periodEnd) => updateStaffing(row.id, { periodEnd })} prefix={`staffing-${row.id}`} />
                          </div>
                          <SourceFields source={row.source} onChange={sourcePatch(row.source, (source) => updateStaffing(row.id, { source }))} idPrefix={`staffing-${row.id}`} />
                        </div>
                      ))}
                    </div>
                    <AddButton label="Add staffing period" onClick={addStaffing} testId="button-add-staffing" />
                    <ReviewControls field="staffing" state={reviewDrafts.staffing} error={reviewErrors.staffing} onChange={(patch) => updateReviews('staffing', patch)} />
                  </section>

                  <section className="tmwp__category" aria-labelledby="tmwp-title-leaders">
                    <CategoryHeading field="leaders" title="Leadership and business contacts" status={requiredFieldStatus(profile, 'leaders')} event={latestByField.get('leaders')} isCurrent={latestByField.get('leaders')?.valueSnapshot === stableTmSnapshot(profile.leaders)} onSchedule={onScheduleFollowUp} disabled={editorLocked} />
                    <p className="tmwp__section-note">Keep medical-director and operational-leader appointments distinct. Use business contact details only.</p>
                    <div className="tmwp__record-list">
                      {values.leaders.map((row, index) => (
                        <div className="tmwp__record" key={row.id} data-testid={`card-leader-${row.id}`}>
                          <RecordTop title={row.role === 'medical-director' ? 'Medical director' : row.role === 'operational-leader' ? 'Operational leader' : `Other leader ${index + 1}`} onRemove={() => removeLeader(row.id)} testId={`button-remove-leader-${row.id}`} />
                          <div className="tmwp__fields tmwp__fields--three">
                            <Field label="Leadership role">
                              <select value={row.role} onChange={(event) => updateLeader(row.id, { role: event.target.value as TmLeaderRecord['role'] })} data-testid={`select-leader-${row.id}-role`}>
                                <option value="medical-director">Medical director</option><option value="operational-leader">Operational leader</option><option value="other">Other</option>
                              </select>
                            </Field>
                            <Field label="Name"><input value={row.name} onChange={(event) => updateLeader(row.id, { name: event.target.value })} data-testid={`input-leader-${row.id}-name`} /></Field>
                            <Field label="Appointment date"><input type="date" value={row.appointmentDate ?? ''} onChange={(event) => updateLeader(row.id, { appointmentDate: optionalValue(event.target.value) })} data-testid={`input-leader-${row.id}-appointment-date`} /></Field>
                            <Field label="Business email"><input type="email" value={row.businessEmail ?? ''} onChange={(event) => updateLeader(row.id, { businessEmail: optionalValue(event.target.value) })} data-testid={`input-leader-${row.id}-business-email`} /></Field>
                            <Field label="Business phone"><input type="tel" value={row.businessPhone ?? ''} onChange={(event) => updateLeader(row.id, { businessPhone: optionalValue(event.target.value) })} data-testid={`input-leader-${row.id}-business-phone`} /></Field>
                            <DatePair startLabel="Effective from" endLabel="Effective to" start={row.effectiveFrom ?? ''} end={row.effectiveTo ?? ''} onStart={(effectiveFrom) => updateLeader(row.id, { effectiveFrom: optionalValue(effectiveFrom) })} onEnd={(effectiveTo) => updateLeader(row.id, { effectiveTo: optionalValue(effectiveTo) })} prefix={`leader-${row.id}`} />
                          </div>
                          <SourceFields source={row.source} onChange={sourcePatch(row.source, (source) => updateLeader(row.id, { source }))} idPrefix={`leader-${row.id}`} />
                        </div>
                      ))}
                    </div>
                    <div className="tmwp__add-row">
                      <AddButton label="Add medical director" onClick={() => addLeader('medical-director')} testId="button-add-medical-director" />
                      <AddButton label="Add operational leader" onClick={() => addLeader('operational-leader')} testId="button-add-operational-leader" />
                      <AddButton label="Add other leader" onClick={() => addLeader('other')} testId="button-add-other-leader" />
                    </div>
                    <ReviewControls field="leaders" state={reviewDrafts.leaders} error={reviewErrors.leaders} onChange={(patch) => updateReviews('leaders', patch)} />
                  </section>

                  <section className="tmwp__category" aria-labelledby="tmwp-title-grantRecipients">
                    <CategoryHeading field="grantRecipients" title="Grant recipient dispositions" status={requiredFieldStatus(profile, 'grantRecipients')} event={latestByField.get('grantRecipients')} isCurrent={latestByField.get('grantRecipients')?.valueSnapshot === stableTmSnapshot(profile.grantRecipients)} onSchedule={onScheduleFollowUp} disabled={editorLocked} />
                    <p className="tmwp__section-note">Award recipients do not establish provider identity, equipment ownership, or supplier relationships.</p>
                    <div className="tmwp__record-list">
                      {values.grantRecipients.map((row, index) => (
                        <div className="tmwp__record" key={row.id} data-testid={`card-grant-recipient-${row.id}`}>
                          <RecordTop title={`Recipient review ${index + 1}`} onRemove={() => removeGrant(row.id)} testId={`button-remove-grant-recipient-${row.id}`} />
                          <div className="tmwp__fields tmwp__fields--three">
                            <Field label="Recipient name"><input value={row.recipientName} onChange={(event) => updateGrant(row.id, { recipientName: event.target.value })} data-testid={`input-grant-${row.id}-recipient-name`} /></Field>
                            <Field label="Source record ID"><input value={row.sourceRecordId} onChange={(event) => updateGrant(row.id, { sourceRecordId: event.target.value })} data-testid={`input-grant-${row.id}-source-record-id`} /></Field>
                            <Field label="Disposition">
                              <select value={row.disposition} onChange={(event) => updateGrant(row.id, { disposition: event.target.value as TmGrantRecipientReview['disposition'] })} data-testid={`select-grant-${row.id}-disposition`}>
                                <option value="confirmed-recipient">Confirmed recipient</option><option value="conflict">Conflict</option><option value="not-provider">Not this provider</option><option value="pending">Pending review</option>
                              </select>
                            </Field>
                            <Field label="Disposition note" className="tmwp__wide">
                              <textarea value={row.note} onChange={(event) => updateGrant(row.id, { note: event.target.value })} rows={2} maxLength={1200} data-testid={`input-grant-${row.id}-note`} placeholder="Source-supported reason for this disposition" />
                            </Field>
                          </div>
                          <SourceFields source={row.source} onChange={sourcePatch(row.source, (source) => updateGrant(row.id, { source }))} idPrefix={`grant-${row.id}`} />
                        </div>
                      ))}
                    </div>
                    <AddButton label="Add grant recipient review" onClick={addGrant} testId="button-add-grant-recipient" />
                    <ReviewControls field="grantRecipients" state={reviewDrafts.grantRecipients} error={reviewErrors.grantRecipients} onChange={(patch) => updateReviews('grantRecipients', patch)} />
                  </section>

                  <section className="tmwp__category" aria-labelledby="tmwp-title-equipment">
                    <CategoryHeading field="equipment" title="Equipment and replacement timing" status={requiredFieldStatus(profile, 'equipment')} event={latestByField.get('equipment')} isCurrent={latestByField.get('equipment')?.valueSnapshot === stableTmSnapshot(profile.equipment)} onSchedule={onScheduleFollowUp} disabled={editorLocked} />
                    <p className="tmwp__section-note">Grant records do not establish ownership. Quantity and replacement timing remain unknown unless independently recorded.</p>
                    <div className="tmwp__record-list">
                      {values.equipment.map((row, index) => (
                        <div className="tmwp__record" key={row.id} data-testid={`card-equipment-${row.id}`}>
                          <RecordTop title={`Equipment model ${index + 1}`} onRemove={() => removeEquipment(row.id)} testId={`button-remove-equipment-${row.id}`} />
                          <div className="tmwp__fields tmwp__fields--three">
                            <Field label="Manufacturer"><input value={row.manufacturer ?? ''} onChange={(event) => updateEquipment(row.id, { manufacturer: optionalValue(event.target.value) })} data-testid={`input-equipment-${row.id}-manufacturer`} /></Field>
                            <Field label="Model"><input value={row.model} onChange={(event) => updateEquipment(row.id, { model: event.target.value })} data-testid={`input-equipment-${row.id}-model`} /></Field>
                            <Field label="Quantity" hint="Blank means not reported; do not enter zero unless source reports zero.">
                              <input type="number" min="0" step="1" value={row.quantity === null ? '' : row.quantity} onChange={(event) => updateEquipment(row.id, { quantity: event.target.value === '' ? null : Number(event.target.value) })} data-testid={`input-equipment-${row.id}-quantity`} />
                            </Field>
                            <Field label="Ownership">
                              <select value={row.ownership} onChange={(event) => updateEquipment(row.id, { ownership: event.target.value as TmEquipmentRecord['ownership'] })} data-testid={`select-equipment-${row.id}-ownership`}>
                                <option value="owned">Owned</option><option value="leased">Leased</option><option value="shared">Shared</option><option value="unknown">Unknown</option>
                              </select>
                            </Field>
                            <Field label="Deployment">
                              <select value={row.deployment} onChange={(event) => updateEquipment(row.id, { deployment: event.target.value as TmEquipmentRecord['deployment'] })} data-testid={`select-equipment-${row.id}-deployment`}>
                                <option value="in-service">In service</option><option value="reserve">Reserve</option><option value="planned">Planned</option><option value="retired">Retired</option><option value="unknown">Unknown</option>
                              </select>
                            </Field>
                            <Field label="Replacement-date status">
                              <select
                                value={row.replacementDateStatus}
                                onChange={(event) => updateEquipment(row.id, {
                                  replacementDateStatus: event.target.value as TmEquipmentRecord['replacementDateStatus'],
                                  ...(event.target.value === 'unknown' ? { replacementDate: undefined } : {}),
                                })}
                                data-testid={`select-equipment-${row.id}-replacement-status`}
                              >
                                <option value="unknown">Unknown</option><option value="confirmed">Confirmed</option>
                              </select>
                            </Field>
                            {row.replacementDateStatus === 'confirmed' ? (
                              <Field label="Confirmed replacement date">
                                <input type="date" value={row.replacementDate ?? ''} onChange={(event) => updateEquipment(row.id, { replacementDate: event.target.value || undefined })} data-testid={`input-equipment-${row.id}-replacement-date`} />
                              </Field>
                            ) : (
                              <div className="tmwp__unknown-date" data-testid={`status-equipment-${row.id}-replacement-date`}>Replacement date: <strong>Unknown</strong></div>
                            )}
                          </div>
                          <SourceFields source={row.source} onChange={sourcePatch(row.source, (source) => updateEquipment(row.id, { source }))} idPrefix={`equipment-${row.id}`} />
                        </div>
                      ))}
                    </div>
                    <AddButton label="Add equipment model" onClick={addEquipment} testId="button-add-equipment" />
                    <ReviewControls field="equipment" state={reviewDrafts.equipment} error={reviewErrors.equipment} onChange={(patch) => updateReviews('equipment', patch)} />
                  </section>

                  <section className="tmwp__category" aria-labelledby="tmwp-title-outcomes">
                    <CategoryHeading field="outcomes" title="Aggregate outcomes" status={requiredFieldStatus(profile, 'outcomes')} event={latestByField.get('outcomes')} isCurrent={latestByField.get('outcomes')?.valueSnapshot === stableTmSnapshot(profile.outcomes)} onSchedule={onScheduleFollowUp} disabled={editorLocked} />
                    <p className="tmwp__section-note"><datalist id="tm-outcome-options">{outcomeMeasures.map(m=><option key={m} value={m}/>)}</datalist>Choose a listed measure for checklist tracking. Other measures remain in history. Each measure keeps its own cohort and reporting period. Enter aggregate counts only; never provide patient-level information.</p>
                    <div className="tmwp__record-list">
                      {values.outcomes.map((row, index) => {
                        const rate = outcomeRate(row);
                        return (
                          <div className="tmwp__record" key={row.id} data-testid={`card-outcome-${row.id}`}>
                            <RecordTop title={`Outcome measure ${index + 1}`} onRemove={() => removeOutcome(row.id)} testId={`button-remove-outcome-${row.id}`} />
                            <div className="tmwp__fields tmwp__fields--three">
                              <Field label="Measure"><input list="tm-outcome-options" value={row.measure} onChange={(event) => updateOutcome(row.id, { measure: event.target.value })} data-testid={`input-outcome-${row.id}-measure`} /></Field>
                              <Field label="Cohort"><input value={row.cohort} onChange={(event) => updateOutcome(row.id, { cohort: event.target.value })} data-testid={`input-outcome-${row.id}-cohort`} /></Field>
                              <DatePair startLabel="Reporting period start" endLabel="Reporting period end" start={row.periodStart} end={row.periodEnd} onStart={(periodStart) => updateOutcome(row.id, { periodStart })} onEnd={(periodEnd) => updateOutcome(row.id, { periodEnd })} prefix={`outcome-${row.id}`} />
                              <Field label="Numerator" hint="Nonnegative whole number.">
                                <input type="number" min="0" step="1" value={Number.isSafeInteger(row.numerator) ? row.numerator : ''} onChange={(event) => updateOutcome(row.id, { numerator: event.target.value === '' ? Number.NaN : Number(event.target.value) })} data-testid={`input-outcome-${row.id}-numerator`} />
                              </Field>
                              <Field label="Denominator" hint="Must be a positive whole number.">
                                <input type="number" min="1" step="1" value={Number.isSafeInteger(row.denominator) ? row.denominator : ''} onChange={(event) => updateOutcome(row.id, { denominator: event.target.value === '' ? Number.NaN : Number(event.target.value) })} data-testid={`input-outcome-${row.id}-denominator`} />
                              </Field>
                              <div className="tmwp__rate" data-testid={`value-outcome-${row.id}-rate`}>
                                <span>Calculated rate</span>
                                <strong>{rate === null ? 'Not available' : `${(rate * 100).toFixed(1)}%`}</strong>
                                <small>{rate === null ? 'Requires valid dates and counts, positive denominator, and numerator ≤ denominator.' : 'Calculated from this row only.'}</small>
                              </div>
                            </div>
                            <SourceFields source={row.source} onChange={sourcePatch(row.source, (source) => updateOutcome(row.id, { source }))} idPrefix={`outcome-${row.id}`} />
                          </div>
                        );
                      })}
                    </div>
                    <AddButton label="Add outcome measure" onClick={addOutcome} testId="button-add-outcome" />
                    <ReviewControls field="outcomes" state={reviewDrafts.outcomes} error={reviewErrors.outcomes} onChange={(patch) => updateReviews('outcomes', patch)} />
                  </section>
                </div>

                <div className="tmwp__form-actions">
                  {role === 'editor' ? (
                    <button type="submit" className="tmwp__save" disabled={isSaving} data-testid="button-save-saved-profile">
                      <Save size={15} />{isSaving ? 'Saving profile…' : 'Save profile and reviews'}
                    </button>
                  ) : (
                    <p className="tmwp__viewer-notice" data-testid="status-viewer-readonly"><ShieldCheck size={15} />Read-only view. Editors manage saved values and follow-ups.</p>
                  )}
                  {form.formState.isDirty && <span className="tmwp__draft-state" data-testid="status-profile-unsaved">Unsaved changes</span>}
                </div>
              </fieldset>
            </form>
          </Form>

          <section className="tmwp__history" aria-labelledby="tmwp-history-title">
            <div className="tmwp__history-heading">
              <div><span className="tmwp__eyebrow">Append-only record</span><h3 id="tmwp-history-title">Review history</h3></div>
              <span className="tmwp__history-count" data-testid="text-profile-history-count">{events.length} {events.length === 1 ? 'event' : 'events'}</span>
            </div>
            {sortedEvents.length === 0 ? (
              <div className="tmwp__history-empty" data-testid="status-profile-history-empty"><FileClock size={16} />No saved review events are available.</div>
            ) : (
              <ol className="tmwp__event-list">
                {sortedEvents.map((event) => {
                  const scope = historyScope(event);
                  return (
                    <li className="tmwp__event" key={event.id} data-testid={`event-profile-review-${event.id}`}>
                      <div className={`tmwp__event-action tmwp__event-action--${event.action}`}>{event.action}</div>
                      <div className="tmwp__event-content">
                        <div className="tmwp__event-title">
                          <strong>{fieldTitles[event.field]}</strong>
                          <span>{formatDateTime(event.verifiedAt)}</span>
                        </div>
                        <p>{event.note}</p>
                        <div className="tmwp__event-scope">
                          <span>Source / effective scope</span>
                          {scope.length ? scope.map((label, index) => <small key={`${event.id}-scope-${index}`}>{label}</small>) : <small>Scope not present in the retained event snapshot.</small>}
                        </div>
                        <small className="tmwp__verifier">Verified by authorized workspace editor · account {event.verifierId}</small>
                        <details className="tmwp__event-snapshots">
                          <summary>View preserved source and value snapshots</summary>
                          <div>
                            <strong>Source evidence</strong>
                            <pre>{formatSnapshot(event.sourceSnapshot)}</pre>
                            <strong>Value reviewed at this revision</strong>
                            <pre>{formatSnapshot(event.valueSnapshot)}</pre>
                          </div>
                        </details>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>
      )}
    </section>
  );
};

const CategoryHeading = ({
  field,
  title,
  status,
  event,
  isCurrent,
  onSchedule,
  disabled,
}: {
  field: TmProfileField;
  title: string;
  status: string;
  event?: TmProfileEvent;
  isCurrent: boolean;
  onSchedule: TmProfilePanelProps['onScheduleFollowUp'];
  disabled: boolean;
}) => {
  const reviewStatus = event && !isCurrent && event.action !== 'flag'
    ? 'Review scope needs refresh'
    : event
    ? event.action === 'flag' ? 'Flagged' : event.action === 'correct' ? 'Corrected' : 'Confirmed'
    : 'Not reviewed';
  return (
    <>
      <div className="tmwp__category-head">
        <div className="tmwp__category-heading">
          <h3 id={`tmwp-title-${field}`}>{title}</h3>
          <span className="tmwp__value-status" data-testid={`status-profile-field-${field}`}>{status}</span>
          <span className={`tmwp__review-status tmwp__review-status--${event?.action ?? 'none'}`} data-testid={`status-profile-review-${field}`}>
            {reviewStatus}
          </span>
        </div>
        <button
          className="tmwp__followup"
          type="button"
          disabled={disabled}
          title={disabled ? 'Follow-up scheduling is available to workspace editors.' : undefined}
          onClick={() => onSchedule(field, `Review ${title.toLowerCase()}`, `Confirm the current ${title.toLowerCase()} details and the source-supported effective scope.`)}
          data-testid={`button-schedule-profile-follow-up-${field}`}
        >
          <CalendarClock size={14} />Follow up
        </button>
      </div>
      {event && <p className="tmwp__latest-event">Latest review: {formatDateTime(event.verifiedAt)} · revision {event.revision}</p>}
    </>
  );
};

const ReviewControls = ({
  field,
  state,
  error,
  onChange,
}: {
  field: TmProfileField;
  state: ReviewDraft;
  error?: string;
  onChange: (patch: Partial<ReviewDraft>) => void;
}) => (
  <div className="tmwp__review-controls" data-testid={`controls-review-${field}`}>
    <div className="tmwp__fields tmwp__fields--review">
      <Field label="Review action">
        <select value={state.action} onChange={(event) => onChange({ action: event.target.value as TmReviewAction | '' })} data-testid={`select-review-action-${field}`}>
          <option value="">No review action</option>
          <option value="confirm">Confirm retained value</option>
          <option value="correct">Correct retained value</option>
          <option value="flag">Flag for follow-up</option>
        </select>
      </Field>
      {state.action && (
        <Field label="Required source / method note" hint="Record what was reviewed or how the correction was established.">
          <textarea value={state.note} rows={2} onChange={(event) => onChange({ note: event.target.value })} data-testid={`input-review-note-${field}`} placeholder="Describe the source or review method" />
          {error && <small className="tmwp__field-error" role="alert" data-testid={`status-review-note-error-${field}`}>{error}</small>}
        </Field>
      )}
    </div>
  </div>
);

const DatePair = ({
  startLabel,
  endLabel,
  start,
  end,
  onStart,
  onEnd,
  prefix,
}: {
  startLabel: string;
  endLabel: string;
  start: string;
  end: string;
  onStart: (value: string) => void;
  onEnd: (value: string) => void;
  prefix: string;
}) => (
  <div className="tmwp__date-pair">
    <Field label={startLabel}><input type="date" value={start} onChange={(event) => onStart(event.target.value)} data-testid={`input-${prefix}-start-date`} /></Field>
    <Field label={endLabel}><input type="date" value={end} onChange={(event) => onEnd(event.target.value)} data-testid={`input-${prefix}-end-date`} /></Field>
  </div>
);

const RecordTop = ({ title, onRemove, testId }: { title: string; onRemove: () => void; testId: string }) => (
  <div className="tmwp__record-top">
    <strong>{title}</strong>
    <button type="button" className="tmwp__remove" onClick={onRemove} aria-label={`Remove ${title.toLowerCase()}`} data-testid={testId}><Trash2 size={14} />Remove</button>
  </div>
);

const AddButton = ({ label, onClick, testId }: { label: string; onClick: () => void; testId: string }) => (
  <button type="button" className="tmwp__add" onClick={onClick} data-testid={testId}><Plus size={14} />{label}</button>
);

export default TmProviderWorkflowPanel;
