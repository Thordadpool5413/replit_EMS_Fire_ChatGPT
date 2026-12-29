import { useQuery } from "@tanstack/react-query";
import { APIProvider, AdvancedMarker, Map } from "@vis.gl/react-google-maps";
import { AlertTriangle, MapPin, PackageCheck, Receipt, Stethoscope, Truck } from "lucide-react";
import type { PublicRetainedMetric, PublicRetainedProviderFacts } from "@workspace/api-client-react";
import type { ProviderProfileRef } from "../navigation/providerProfileUrl";
import { loadPublicRetainedProviderFacts, publicRetainedFactsQuery } from "../services/publicRetainedProviderFacts";

const mapKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

function amount(value: number, unit: PublicRetainedMetric["unit"]) {
  if (unit === "USD") return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
  if (unit === "percent") return `${value}%`;
  if (unit === "minutes") return `${value} min`;
  if (unit === "years") return `${value} years`;
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value) + (unit === "claims" ? " claims" : unit === "units" ? " units" : "");
}

function MetricSection({
  title,
  metrics,
  empty,
  icon: Icon,
}: {
  title: string;
  metrics: PublicRetainedMetric[];
  empty: string;
  icon: typeof Truck;
}) {
  return (
    <section className="prf-section">
      <h3><Icon size={17} aria-hidden="true" /> {title}</h3>
      {metrics.length ? (
        <ul className="prf-fact-list">
          {metrics.map((metric, index) => (
            <li key={`${metric.label}:${index}`}>
              <span>{metric.label}</span>
              <strong>{amount(metric.value, metric.unit)}</strong>
              <small>Agency-level · {metric.reportingPeriod ?? "Reporting period not recorded"}</small>
            </li>
          ))}
        </ul>
      ) : <p className="prf-muted">{empty}</p>}
    </section>
  );
}

function FactsBody({ facts }: { facts: PublicRetainedProviderFacts }) {
  if (facts.status === "ambiguous") {
    return <p className="prf-muted"><AlertTriangle size={16} aria-hidden="true" /> More than one saved record has this exact native key. Retained facts are withheld rather than guessed.</p>;
  }
  if (facts.status !== "available" || !facts.provider) {
    return <p className="prf-muted">No exact matching saved provider record is available in this development environment. The public directory profile remains available.</p>;
  }
  return (
    <div className="prf-body" data-testid="public-retained-provider-facts">
      <section className="prf-section">
        <h3><MapPin size={17} aria-hidden="true" /> Service designation</h3>
        <p>{facts.provider.serviceClassification ?? "No service classification is retained on this saved record."}</p>
      </section>

      <MetricSection title="Operations" metrics={facts.operations} empty="No reviewed agency-level operating counts are retained on this record." icon={Truck} />
      <MetricSection title="Clinical measures" metrics={facts.clinical} empty="No reviewed agency-level clinical counts or measures are retained on this record." icon={Stethoscope} />
      <MetricSection title="Billing history" metrics={facts.billing} empty="No reviewed aggregate billing facts are retained on this record. Denial rates are not shown." icon={Receipt} />

      <section className="prf-section">
        <h3><PackageCheck size={17} aria-hidden="true" /> Grants and equipment</h3>
        {facts.grants.length === 0 && facts.equipment.length === 0
          ? <p className="prf-muted">No reviewed grant or equipment facts are retained on this record.</p>
          : <>
            {facts.grants.length > 0 && <ul className="prf-fact-list">
              {facts.grants.map((grant, index) => (
                <li key={`${grant.program}:${grant.fiscalYear}:${index}`}>
                  <span>{grant.program} · {grant.fiscalYear}</span>
                  <strong>{grant.amount === null ? "Amount not recorded" : amount(grant.amount, "USD")}</strong>
                  <small>{grant.status.replaceAll("_", " ")}</small>
                </li>
              ))}
            </ul>}
            {facts.equipment.length > 0 && <ul className="prf-fact-list">
              {facts.equipment.map((item, index) => (
                <li key={`${item.category}:${index}`}>
                  <span>{item.category}</span>
                  <strong>{item.item ?? "Item not recorded"}</strong>
                  <small>
                    {item.count !== null ? `${item.count.toLocaleString()} recorded` : "Count not recorded"}
                    {item.ageYears !== null ? ` · ${item.ageYears} years old` : ""}
                    {item.replacementCycleYears !== null ? ` · ${item.replacementCycleYears}-year replacement cycle` : ""}
                    {" · "}{item.reportingPeriod ?? "Period not recorded"}
                  </small>
                </li>
              ))}
            </ul>}
          </>}
      </section>

      <section className="prf-section">
        <h3><MapPin size={17} aria-hidden="true" /> Retained provider location</h3>
        {facts.location ? (
          <div className="prf-map-wrap" data-testid="public-retained-provider-map">
            {mapKey ? (
              <APIProvider apiKey={mapKey} libraries={["marker"]}>
                <Map
                  mapId="DEMO_MAP_ID"
                  defaultCenter={{ lat: facts.location.latitude, lng: facts.location.longitude }}
                  defaultZoom={12}
                  gestureHandling="cooperative"
                  aria-label="Source-reviewed provider location map"
                >
                  <AdvancedMarker
                    position={{ lat: facts.location.latitude, lng: facts.location.longitude }}
                    title="Source-reviewed provider location"
                  >
                    <span className="prf-map-marker" aria-hidden="true" />
                  </AdvancedMarker>
                </Map>
              </APIProvider>
            ) : <p className="prf-muted">A reviewed map point is retained, but map display is not configured in this build.</p>}
            <p className="prf-muted">Source-reviewed provider location · {[facts.location.city, facts.location.county, facts.location.state].filter(Boolean).join(", ") || "Area not recorded"}</p>
          </div>
        ) : <p className="prf-muted">No source-reviewed provider map point is retained on this record. The linked public profile may show independently sourced station locations.</p>}
      </section>

      <section className="prf-section">
        <h3>Fieldwork status</h3>
        <p>{facts.openFollowUpCount === null
          ? "Open follow-up count is not retained on this record."
          : `${facts.openFollowUpCount.toLocaleString()} open follow-up${facts.openFollowUpCount === 1 ? "" : "s"} recorded.`}</p>
        <small className="prf-muted">Only the count is shown; notes, task text, dates, and staff identities are excluded.</small>
      </section>

      <p className="prf-disclosure">Exact registry key match only. Unreviewed, unsupported, or absent development data is not filled with estimates.</p>
    </div>
  );
}

export function PublicRetainedProviderFactsPanel({ ref, compact = false }: { ref: ProviderProfileRef; compact?: boolean }) {
  const queryParams = publicRetainedFactsQuery(ref);
  const query = useQuery({
    queryKey: ["public-retained-provider-facts", queryParams],
    enabled: Boolean(queryParams),
    queryFn: ({ signal }) => queryParams ? loadPublicRetainedProviderFacts(queryParams, signal) : Promise.reject(new Error("Unsupported registry family")),
    staleTime: 60_000,
    retry: false,
  });

  return (
    <section className={`prf-panel${compact ? " prf-panel--compact" : ""}`} aria-labelledby="prf-title">
      <div className="prf-heading">
        <div>
          <p className="prf-eyebrow">Public read-only projection</p>
          <h2 id="prf-title">Retained provider facts</h2>
          <p>Exact state and registry identity match. Only reviewed aggregate business facts are displayed.</p>
        </div>
      </div>
      {!queryParams && <p className="prf-muted">This registry namespace has no supported exact saved-account key. The public profile remains visible.</p>}
      {queryParams && query.isPending && <p className="prf-muted" role="status">Checking exact saved-provider facts…</p>}
      {queryParams && query.isError && <p className="prf-error" role="status">Saved provider facts are temporarily unavailable. The public profile remains available.</p>}
      {query.data && <FactsBody facts={query.data} />}
    </section>
  );
}

