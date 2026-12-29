import {RetainedProfile} from './RetainedWorkspace';
import { useInfiniteQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Building2, ChevronDown, ChevronUp, Search } from "lucide-react";
import { loadPublicSavedAgencyDirectory } from "../services/publicSavedAgencyDirectory";
import type { PublicSavedAgencyDirectoryRow } from "@workspace/api-client-react";
import { profileRefForPublicRegistryIdentifier } from "../services/publicRetainedProviderFacts";
import { providerProfileHref } from "../navigation/providerProfileUrl";
import { PublicRetainedProviderFactsPanel } from "./PublicRetainedProviderFactsPanel";
import "./PublicSavedAgencyDirectory.css";

const PAGE_SIZE = 40;

const safeLocation = (row: PublicSavedAgencyDirectoryRow) =>
  [row.city, row.county, row.state, row.zip].filter(Boolean).join(", ");

const accountKey = (row: PublicSavedAgencyDirectoryRow, index: number) =>
  [row.state, row.registryIdentifier, row.name, row.address, index].join("|");

export function PublicSavedAgencyDirectory({ stateCode }: { stateCode?: string }) {
  const [search, setSearch] = useState("");
  const [openedKey, setOpenedKey] = useState<string | null>(null);
  const term = search.trim();
  const readyToSearch = term.length === 0 || term.length >= 2;
  const normalizedState = stateCode && /^[A-Za-z]{2}$/.test(stateCode) ? stateCode.toUpperCase() : undefined;
  const directory = useInfiniteQuery({
    queryKey: ["public-saved-agency-directory", normalizedState, readyToSearch ? term.toLocaleLowerCase() : "too-short"],
    enabled: readyToSearch,
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => loadPublicSavedAgencyDirectory({
      ...(normalizedState ? { stateCode: normalizedState } : {}),
      ...(term ? { q: term } : {}),
      offset: pageParam,
      limit: PAGE_SIZE,
    }, signal),
    getNextPageParam: (page) => page.nextOffset ?? undefined,
    staleTime: 60_000,
    retry: false,
  });
  const rows = useMemo(
    () => directory.data?.pages.flatMap((page) => page.records) ?? [],
    [directory.data],
  );

  return (
    <section className="psad" aria-labelledby="psad-heading" data-testid="public-saved-agency-directory">
      <header className="psad__header">
        <div>
          <p className="psad__eyebrow">Read-only public directory</p>
          <h2 id="psad-heading"><Building2 size={19} aria-hidden="true" /> Saved provider accounts</h2>
          <p>Open a saved account to compare its registry record, field questions and operating history.</p>
        </div>
      </header>

      <label className="psad__search">
        <Search size={17} aria-hidden="true" />
        <span className="sr-only">Search saved provider accounts</span>
        <input
          type="search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setOpenedKey(null);
          }}
          placeholder="Search saved accounts by name, identifier, or location"
          data-testid="input-public-saved-agency-search"
        />
      </label>

      {!readyToSearch && <p className="psad__status" role="status">Enter at least two characters to search saved accounts.</p>}
      {readyToSearch && directory.isPending && <p className="psad__status" role="status">Loading saved provider accounts…</p>}
      {readyToSearch && directory.isError && (
        <p className="psad__error" role="alert">
          Saved provider accounts are temporarily unavailable. This is not an empty-directory result.
          <button type="button" onClick={() => void directory.refetch()}>Retry</button>
        </p>
      )}
      {readyToSearch && directory.isSuccess && rows.length === 0 && (
        <p className="psad__status" role="status">No saved provider accounts match this search.</p>
      )}

      {rows.length > 0 && (
        <ul className="psad__list">
          {rows.map((row, index) => {
            const key = accountKey(row, index);
            const expanded = key === openedKey;
            const profileRef = profileRefForPublicRegistryIdentifier(row.registryIdentifier, row.state);
            return (
              <li className="psad__row" key={key}>
                <div className="psad__row-main">
                  <div>
                    <h3>{row.name}</h3>
                    <p>{[row.discipline, safeLocation(row)].filter(Boolean).join(" · ") || "Location not recorded"}</p>
                    {row.registryIdentifier && <p className="psad__identifier">{row.registryIdentifier}</p>}
                    {profileRef && <a className="psad__profile-link" href={providerProfileHref(profileRef)}>Open public provider profile</a>}
                  </div>
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setOpenedKey(expanded ? null : key)}
                    data-testid={`button-open-public-saved-account-${index}`}
                  >
                    {expanded ? "Close account" : "Open account"}
                    {expanded ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
                  </button>
                </div>
                {expanded && (
                  <div data-testid="public-saved-account-details">
                    <dl className="psad__details">
                      <div><dt>Public registry identifier</dt><dd>{row.registryIdentifier ?? "Not recorded"}</dd></div>
                      <div><dt>Organization</dt><dd>{row.name}</dd></div>
                      <div><dt>Discipline</dt><dd>{row.discipline ?? "Not recorded"}</dd></div>
                      <div><dt>Saved service designation</dt><dd>{row.serviceClassification ?? "See linked source reports"}</dd></div>
                      <div><dt>Business website</dt><dd>{row.website ? <a href={row.website} target="_blank" rel="noreferrer">{row.website}</a> : "Not recorded"}</dd></div>
                      <div><dt>Business address</dt><dd>{row.address ?? "Not recorded"}</dd></div>
                      <div><dt>City</dt><dd>{row.city ?? "Not recorded"}</dd></div>
                      <div><dt>State</dt><dd>{row.state ?? "Not recorded"}</dd></div>
                      <div><dt>County</dt><dd>{row.county ?? "Not recorded"}</dd></div>
                      <div><dt>ZIP</dt><dd>{row.zip ?? "Not recorded"}</dd></div>
                    </dl>
                    {profileRef && <PublicRetainedProviderFactsPanel ref={profileRef} compact />}
                    {profileRef && <RetainedProfile record={profileRef} />}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {directory.hasNextPage && (
        <button
          type="button"
          className="psad__more"
          disabled={directory.isFetchingNextPage}
          onClick={() => void directory.fetchNextPage()}
        >
          {directory.isFetchingNextPage ? "Loading more…" : "Load more saved accounts"}
        </button>
      )}
    </section>
  );
}
