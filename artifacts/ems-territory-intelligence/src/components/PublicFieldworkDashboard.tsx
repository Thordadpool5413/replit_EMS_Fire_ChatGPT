import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  Check,
  ClipboardList,
  FileText,
  Search,
  ShieldCheck,
  Trash2,
  UsersRound,
} from 'lucide-react';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type {
  DeviceFieldworkFollowUp,
  DeviceFieldworkItem,
  DeviceFieldworkNote,
  PublicDirectoryProvider,
} from '../services/publicFieldwork';
import { PublicProviderSearch } from './PublicProviderSearch';
import './PublicFieldworkDashboard.css';
import {WeeklyVisits} from './WeeklyVisits';

export type {
  DeviceFieldworkFollowUp,
  DeviceFieldworkItem,
  DeviceFieldworkNote,
  PublicDirectoryProvider,
} from '../services/publicFieldwork';

export interface PublicFieldworkDashboardProps {
  items: DeviceFieldworkItem[];
  storageError?: string;
  catalogStatus: 'loading' | 'ready' | 'error';
  onRetryCatalog: () => void;
  onAddDirectoryProvider: (provider: PublicDirectoryProvider) => void;
  deviceProviderIds: ReadonlySet<string>;
  onOpenProvider: (providerId: string) => void;
  onAddNote: (providerId: string, text: string, nextAction: string) => boolean;
  onAddFollowUp: (providerId: string, title: string, dueDate: string) => boolean;
  onToggleFollowUp: (providerId: string, followUpId: string) => void;
  onRemoveProvider: (providerId: string) => void;
}

const placeName = (provider: PublicDirectoryProvider) =>
  [provider.city, provider.county, provider.stateCode].filter(Boolean).join(', ');

const formatDate = (value: string) => {
  if (!value) return 'Date not set';
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
};

const noteSchema = z.object({
  text: z.string().trim().min(1, 'Add a note before saving.').max(2000, 'Keep notes under 2,000 characters.'),
  nextAction: z.string().trim().max(240, 'Keep next actions under 240 characters.'),
});

const isValidDateOnly = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const followUpSchema = z.object({
  title: z.string().trim().min(1, 'Enter a follow-up title.').max(160, 'Keep titles under 160 characters.'),
  dueDate: z.string().refine(isValidDateOnly, 'Choose a valid due date.'),
});

interface ProviderFieldworkEditorProps {
  providerId: string;
  item: DeviceFieldworkItem;
  validationId: string;
  onAddNote: PublicFieldworkDashboardProps['onAddNote'];
  onAddFollowUp: PublicFieldworkDashboardProps['onAddFollowUp'];
  onToggleFollowUp: PublicFieldworkDashboardProps['onToggleFollowUp'];
}

const ProviderFieldworkEditor = ({
  providerId,
  item,
  validationId,
  onAddNote,
  onAddFollowUp,
  onToggleFollowUp,
}: ProviderFieldworkEditorProps) => {
  const [saveError, setSaveError] = useState('');
  const noteForm = useForm<z.infer<typeof noteSchema>>({
    resolver: zodResolver(noteSchema),
    defaultValues: { text: '', nextAction: '' },
  });
  const followUpForm = useForm<z.infer<typeof followUpSchema>>({
    resolver: zodResolver(followUpSchema),
    defaultValues: { title: '', dueDate: '' },
  });
  const saveNote = noteForm.handleSubmit(({ text, nextAction }) => {
    setSaveError('');
    if (onAddNote(providerId, text, nextAction)) noteForm.reset();
    else setSaveError('The note was not saved. Your entered text is still available to retry.');
  });
  const saveFollowUp = followUpForm.handleSubmit(({ title, dueDate }) => {
    setSaveError('');
    if (onAddFollowUp(providerId, title, dueDate)) followUpForm.reset();
    else setSaveError('The follow-up was not saved. Your entered details are still available to retry.');
  });

  return (
    <>
      <Form {...noteForm}>
        <form className="pfd__entry" onSubmit={saveNote} noValidate>
          <h4><FileText size={15} /> Add a field note</h4>
          <FormField
            control={noteForm.control}
            name="text"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Note</FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    rows={3}
                    maxLength={2000}
                    placeholder="Record a conversation or observation (no patient information)."
                    data-testid={`input-field-note-${providerId}`}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={noteForm.control}
            name="nextAction"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Next action</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    maxLength={240}
                    placeholder="Optional next step"
                    data-testid={`input-next-action-${providerId}`}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <button className="pfd__submit" type="submit" data-testid={`button-save-field-note-${providerId}`}>Save note on this device</button>
        </form>
      </Form>
      <Form {...followUpForm}>
        <form className="pfd__entry pfd__entry--follow" onSubmit={saveFollowUp} noValidate>
          <h4><CalendarClock size={15} /> Schedule a follow-up</h4>
          <FormField
            control={followUpForm.control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Follow-up title</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    maxLength={160}
                    placeholder="What needs a follow-up?"
                    data-testid={`input-follow-up-title-${providerId}`}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={followUpForm.control}
            name="dueDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Due date</FormLabel>
                <FormControl>
                  <Input {...field} type="date" data-testid={`input-follow-up-date-${providerId}`} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <button className="pfd__submit pfd__submit--quiet" type="submit" data-testid={`button-save-follow-up-${providerId}`}>Add follow-up</button>
        </form>
      </Form>
      {saveError && <p className="pfd__validation" role="alert" data-testid={validationId}>{saveError}</p>}
      {(item.notes.length > 0 || item.followUps.length > 0) && (
        <div className="pfd__entries">
          {item.followUps.length > 0 && <div className="pfd__entry-group"><h4>Follow-ups</h4>{item.followUps.map((followUp) => (
            <div className={`pfd__follow-row${followUp.status === 'done' ? ' is-done' : ''}`} key={followUp.id} data-testid={`row-follow-up-${followUp.id}`}>
              <button type="button" className="pfd__toggle" onClick={() => onToggleFollowUp(providerId, followUp.id)} aria-label={`${followUp.status === 'done' ? 'Reopen' : 'Complete'} follow-up: ${followUp.title}`} data-testid={`button-toggle-follow-up-${followUp.id}`}><span>{followUp.status === 'done' && <Check size={12} />}</span></button>
              <div><strong>{followUp.title}</strong><small>{formatDate(followUp.dueDate)}</small></div>
              <span className="pfd__status">{followUp.status === 'done' ? 'Done' : 'Open'}</span>
            </div>
          ))}</div>}
          {item.notes.length > 0 && <div className="pfd__entry-group"><h4>Recent notes</h4>{[...item.notes].reverse().map((note) => (
            <article className="pfd__note" key={note.id} data-testid={`card-field-note-${note.id}`}>
              <time dateTime={note.createdAt}>{formatDate(note.createdAt)}</time>
              <p>{note.text}</p>
              {note.nextAction && <small><b>Next:</b> {note.nextAction}</small>}
            </article>
          ))}</div>}
        </div>
      )}
    </>
  );
};

export const PublicFieldworkDashboard = ({
  items,
  storageError,
  catalogStatus,
  onRetryCatalog,
  onAddDirectoryProvider,
  deviceProviderIds,
  onOpenProvider,
  onAddNote,
  onAddFollowUp,
  onToggleFollowUp,
  onRemoveProvider,
}: PublicFieldworkDashboardProps) => {
  const [query, setQuery] = useState('');
  const [state, setState] = useState('all');
  const [activeProviderId, setActiveProviderId] = useState<string | null>(null);
  return (
    <main className="pfd" data-testid="workspace-public-fieldwork">
      <header className="pfd__hero">
        <div className="pfd__hero-copy">
          <div className="pfd__eyebrow"><span aria-hidden="true" /> Public directory / fieldwork</div>
          <h1>Keep the next conversation<br /><em>close at hand.</em></h1>
          <p>Plan your calls, open the provider record and prepare field checks for review.</p>
        </div>
        <div className="pfd__hero-stamp" aria-hidden="true"><ClipboardList size={30} strokeWidth={1.5} /><span>FIELD<br />DESK</span></div>
      </header>

      <WeeklyVisits/>
      <section className="pfd__privacy" data-testid="status-device-privacy">
        <ShieldCheck size={20} aria-hidden="true" />
        <div>
          <strong>Device drafts below · Your fieldwork stays in this browser.</strong>
          <p>Provider visit plans have separate options for sharing field checks. Do not enter patient information.</p>
        </div>
      </section>

      {storageError && (
        <div className="pfd__alert" role="alert" data-testid="status-storage-error">
          <AlertTriangle size={18} /><span><strong>Device storage needs attention.</strong> {storageError}</span>
        </div>
      )}

      <section className="pfd__counts" aria-label="Directory and personal work counts">
        <div className="pfd__count pfd__count--directory" data-testid="metric-live-directory-count">
          <span className="pfd__count-mark"><UsersRound size={17} /></span>
          <span className="pfd__count-label">Public directory</span>
          <strong>—</strong>
          <small>Results counted after search</small>
        </div>
        <div className="pfd__count pfd__count--work" data-testid="metric-device-provider-count">
          <span className="pfd__count-mark"><FileText size={17} /></span>
          <span className="pfd__count-label">Your device work</span>
          <strong>{items.length.toLocaleString()}</strong>
          <small>{items.length === 1 ? 'provider saved here' : 'providers saved here'}</small>
        </div>
      </section>

      <div className="pfd__columns">
        <section className="pfd__directory" aria-labelledby="pfd-directory-title">
          <div className="pfd__section-head">
            <div><span className="pfd__kicker">01 / Find a provider</span><h2 id="pfd-directory-title">Public directory</h2></div>
          </div>
          <label className="pfd__search">
            <Search size={17} aria-hidden="true" />
            <span className="pfd__sr-only">Search national public providers by name, place, state, or type</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search national providers" data-testid="input-public-provider-search" />
            {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear provider search" data-testid="button-clear-provider-search">Clear</button>}
          </label>
          <PublicProviderSearch
            scope={{ state, countyFips: '', city: '', zip: '', category: 'all', query }}
            agencies={[]}
            onState={setState}
            onOpen={(provider) => onOpenProvider(provider.id)}
            onAddToDevice={onAddDirectoryProvider}
            deviceProviderIds={deviceProviderIds}
            catalogStatus={catalogStatus}
            onRetryCatalog={onRetryCatalog}
          />
        </section>

        <section className="pfd__work" aria-labelledby="pfd-work-title">
          <div className="pfd__section-head">
            <div><span className="pfd__kicker">02 / Your browser only</span><h2 id="pfd-work-title">My fieldwork</h2></div>
            <span className="pfd__work-badge" data-testid="text-device-work-total">{items.length} saved</span>
          </div>
          {items.length === 0 ? (
            <div className="pfd__empty pfd__empty--work" data-testid="status-device-work-empty">
              <span className="pfd__empty-icon"><ClipboardList size={19} /></span>
              <strong>Your fieldwork starts here</strong>
              <p>Add a provider from the directory to keep a note or schedule a follow-up on this device.</p>
            </div>
          ) : (
            <div className="pfd__work-list" data-testid="list-device-fieldwork">
              {items.map((item) => {
                const provider = item.provider;
                const expanded = activeProviderId === provider.id;
                const openFollowUps = item.followUps.filter((followUp) => followUp.status === 'open').length;
                return (
                  <article className={`pfd__work-card${expanded ? ' is-open' : ''}`} key={provider.id} data-testid={`card-device-fieldwork-${provider.id}`}>
                    <div className="pfd__work-card-head">
                      <button type="button" className="pfd__work-name" onClick={() => setActiveProviderId(expanded ? null : provider.id)} data-testid={`button-expand-device-work-${provider.id}`} aria-expanded={expanded}>
                        <span className="pfd__work-kind">{provider.kind || 'Provider'}</span>
                        <strong>{provider.name}</strong>
                        <small>{placeName(provider) || 'Location not listed'}</small>
                      </button>
                      <button type="button" className="pfd__remove" onClick={() => {
                        if (window.confirm(`Remove ${provider.name} and its device-only notes and follow-ups?`)) {
                          onRemoveProvider(provider.id);
                          if (expanded) setActiveProviderId(null);
                        }
                      }} aria-label={`Remove ${provider.name} from device work`} title="Remove device work" data-testid={`button-remove-device-work-${provider.id}`}><Trash2 size={16} /></button>
                    </div>
                    <div className="pfd__work-meta">
                      <span><FileText size={13} />{item.notes.length} {item.notes.length === 1 ? 'note' : 'notes'}</span>
                      <span><CalendarClock size={13} />{openFollowUps} open {openFollowUps === 1 ? 'follow-up' : 'follow-ups'}</span>
                      <button type="button" onClick={() => onOpenProvider(provider.id)} data-testid={`button-open-saved-profile-${provider.id}`}>View profile <ArrowUpRight size={13} /></button>
                    </div>
                    {expanded && (
                      <div className="pfd__details" data-testid={`panel-device-work-details-${provider.id}`}>
                        <ProviderFieldworkEditor
                          providerId={provider.id}
                          item={item}
                          validationId={`status-fieldwork-save-${provider.id}`}
                          onAddNote={onAddNote}
                          onAddFollowUp={onAddFollowUp}
                          onToggleFollowUp={onToggleFollowUp}
                        />
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
      <footer className="pfd__footer" data-testid="status-public-fieldwork-boundary">
        <span><ShieldCheck size={15} /> Public directory facts are separate from your private device notes.</span>
        <span>Removing a provider removes only its fieldwork from this browser.</span>
      </footer>
    </main>
  );
};

export default PublicFieldworkDashboard;
