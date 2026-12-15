/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ComposedChart, 
  Line, 
  ReferenceLine,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Cell
} from 'recharts';
import { Agency, PredictiveWeights } from '../types';
import { calculatePulseIqContributions, DEFAULT_WEIGHTS, getPulseIqWeightDetails } from '../utils/pulseIqScoring';
import { getPulseIqTerritoryRanks, rankByPulseIqScore, type PulseIqTerritoryRank } from '../utils/pulseIqRanking';
import { PulseIqRegionalTooltipFactors } from './PulseIqRegionalTooltipFactors';
import { ALL_50_STATES_SUMMARIES } from '../data/nationalGeographicData';
import { territoryEngine } from '../services/territoryIntelligenceEngine';
import { canonicalizeAgencyCounty } from '../utils/countyIdentity';
import { matchesAgencyScope } from '../utils/providerRecordTrust';
import { availableTerritoryScore, documentedPlanningEstimate, reportedMonitorFleet, selectedTerritoryAccounts, summarizeKnownNumbers, averageKnownNumbers } from '../utils/territoryCommercialValues';
import { formatCurrency } from '../utils/formatters';
import { 
  BarChart3, 
  Layers, 
  TrendingUp, 
  MapPin, 
  Activity, 
  Sliders, 
  Sparkles, 
  ChevronRight, 
  Building2, 
  DollarSign, 
  Award,
  ArrowUpDown,
  Filter,
  Flame,
  Siren,
  Maximize2,
  RotateCcw,
  HelpCircle,
  Info
} from 'lucide-react';
import { UnderstandingPulseIqModal } from './UnderstandingPulseIqModal';

interface PulseIqRegionalBreakdownChartProps {
  selectedState: string;
  selectedCounty: string;
  agencies: Agency[];
  onSelectCounty?: (countyName: string) => void;
  onSelectState?: (stateCode: string) => void;
  onSelectAgency?: (agency: Agency) => void;
  globalCategory?: 'all' | 'ems' | 'fire';
  onOpenWeightsModal?: () => void;
  weights?: PredictiveWeights;
}

type ChartMode = 'stacked_breakdown' | 'benchmark' | 'radar' | 'pipeline';

type RegionalScoreRow = {
  id: string;
  score: number | null;
  pipelineValue: number | null;
  fleetAge: number | null;
  name: string;
  hasAgencies?: boolean;
  territoryRank?: PulseIqTerritoryRank;
};

function addTerritoryRanks<T extends RegionalScoreRow>(rows: readonly T[]): T[] {
  if (rows.length < 2) return [...rows];
  const ranks = getPulseIqTerritoryRanks(rows.filter(row=>row.score!==null), (row) => row.score ?? -1);
  return rows.map((row) => ({ ...row, territoryRank: ranks.get(row) }));
}

function sortRegionalRows<T extends RegionalScoreRow>(
  rows: readonly T[],
  sortBy: 'score' | 'value' | 'fleetAge' | 'name'
): T[] {
  if (sortBy === 'score') {
    return rankByPulseIqScore(rows, (row) => row.score ?? -1);
  }

  return [...rows].sort((a, b) => {
    if (sortBy === 'value') return (b.pipelineValue ?? -1) - (a.pipelineValue ?? -1);
    if (sortBy === 'fleetAge') return (b.fleetAge ?? -1) - (a.fleetAge ?? -1);
    return a.name.localeCompare(b.name);
  });
}

export const PulseIqRegionalBreakdownChart: React.FC<PulseIqRegionalBreakdownChartProps> = ({
  selectedState,
  selectedCounty,
  agencies,
  onSelectCounty,
  onSelectState,
  onSelectAgency,
  globalCategory = 'all',
  onOpenWeightsModal,
  weights = DEFAULT_WEIGHTS
}) => {
  const [chartMode, setChartMode] = useState<ChartMode>('stacked_breakdown');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'ems' | 'fire'>(globalCategory);
  const [limitCount, setLimitCount] = useState<number>(12);
  const [sortBy, setSortBy] = useState<'score' | 'value' | 'fleetAge' | 'name'>('score');
  const [showUnderstandingModal, setShowUnderstandingModal] = useState<boolean>(false);

  // Synchronize category filter whenever parent globalCategory prop changes
  useEffect(() => {
    if (globalCategory) {
      setCategoryFilter(globalCategory);
    }
  }, [globalCategory]);

  // The supplied population is authoritative for this view, even when empty.
  const effectiveAgencies = useMemo(() => selectedTerritoryAccounts(agencies ?? []), [agencies]);

  // Helper to resolve state code reliably from any format (2-letter code or state name)
  const resolveStateCode = (raw?: string): string => {
    if (!raw) return 'all';
    const clean = raw.trim();
    if (!clean || clean.toLowerCase() === 'all') return 'all';
    const upper = clean.toUpperCase();
    if (ALL_50_STATES_SUMMARIES[upper]) return upper;
    const match = Object.entries(ALL_50_STATES_SUMMARIES).find(
      ([code, s]) => s.state.toLowerCase() === clean.toLowerCase()
    );
    if (match) return match[0];
    return upper;
  };

  // Normalized geographic selection parameters
  const normalizedState = resolveStateCode(selectedState);
  const normalizedCounty = (selectedCounty || 'all').trim();

  // Aggregate one selected account at most once. Geography is recorded county
  // assignment, not an assertion of exclusive operating/service territory.
  const { chartData, regionalStats, scopeTitle, scopeSubtitle } = useMemo(() => {
    const categoryAgencies = effectiveAgencies.filter(a =>
      categoryFilter === 'all' || matchesAgencyScope(a, categoryFilter));
    const countyOf = (a: Agency) => {
      const c = canonicalizeAgencyCounty(a);
      if (!c.stateCode || !ALL_50_STATES_SUMMARIES[c.stateCode.toUpperCase()]) return undefined;
      const name = c.county ? territoryEngine.getCountyRecord(c.stateCode, c.county) : undefined;
      if (c.countyFips) {
        const record = territoryEngine.getCountyRecord(c.stateCode, String(c.countyFips));
        return record && (!c.county || name?.countyFips === record.countyFips) ? record : undefined;
      }
      return name;
    };
    const selected = normalizedCounty !== 'all'
      ? territoryEngine.getCountyRecord(normalizedState, normalizedCounty) : undefined;
    const scoped = categoryAgencies.filter(a =>
      normalizedCounty !== 'all' ? !!selected && countyOf(a)?.countyFips === selected.countyFips
      : normalizedState === 'all' || a.stateCode?.toUpperCase() === normalizedState);
    const groupMap = new Map<string,{name:string;stateCode:string;accounts:Agency[];agencyObj?:Agency;drillable:boolean}>();
    for (const a of scoped) {
      if (normalizedCounty !== 'all') {
        groupMap.set(a.id,{name:a.name,stateCode:a.stateCode,accounts:[a],agencyObj:a,drillable:true});
        continue;
      }
      const state = a.stateCode?.toUpperCase() ?? '';
      const county = normalizedState === 'all' ? undefined : countyOf(a);
      const knownState = !!ALL_50_STATES_SUMMARIES[state];
      const key = normalizedState === 'all' ? (knownState ? state : 'unassigned-state') : (county?.countyFips ?? 'unassigned-county');
      const name = normalizedState === 'all' ? (knownState ? ALL_50_STATES_SUMMARIES[state].state : 'State not mapped') : (county?.countyName ?? 'County not mapped');
      let group = groupMap.get(key);
      if (!group) {
        group={name,stateCode:knownState?state:'',accounts:[],drillable:normalizedState==='all'?knownState:!!county};
        groupMap.set(key,group);
      }
      group.accounts.push(a);
    }
    const scoreFor = (a:Agency) => availableTerritoryScore(a,weights);
    const aggregate = (accounts: Agency[]) => {
      const scored=accounts.map(a=>({a,score:scoreFor(a)})).filter(x=>x.score!==null);
      const scores=scored.map(x=>x.score);
      const score=averageKnownNumbers(scores);
      const contributions=scored.map(x=>calculatePulseIqContributions(x.a,weights));
      const factor=(key:keyof ReturnType<typeof calculatePulseIqContributions>)=>averageKnownNumbers(contributions.map(c=>c[key]));
      const model=summarizeKnownNumbers(accounts.map(documentedPlanningEstimate));
      const fleets=accounts.map(reportedMonitorFleet);
      const brands=new Map<string,number>();
      for(const f of fleets)if(f.brand)brands.set(f.brand,(brands.get(f.brand)??0)+1);
      const fleetBrand=[...brands].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0]?.[0]??null;
      const top=[...scored].sort((a,b)=>(b.score??-1)-(a.score??-1))[0];
      return {
        score:score===null?null:Math.round(score*10)/10,
        peakScore:top?.score??null, scoreCount:scored.length,
        pipelineValue:model.value, modelCount:model.knownCount,
        pipelineFormatted:formatCurrency(model.value,{fallback:'Not reported'}),
        accountCount:accounts.length, fleetBrand, fleetAge:averageKnownNumbers(fleets.map(f=>f.age)),
        clinicalAcuity:factor('clinicalAcuityPts'), fleetObsolescence:factor('fleetObsolescencePts'),
        softwareWhitespace:factor('softwareWhitespacePts'), budgetGrant:factor('budgetGrantReadinessPts'),
        cmsRecovery:0, demographics:0, topAccountName:top?.a.name, topAccountObj:top?.a
      };
    };
    const rows=[...groupMap].map(([id,g])=>({
      id,name:g.name,fullName:g.name,shortName:normalizedState==='all'?(g.stateCode||'Unmapped'):g.name,
      axisLabel:g.name.length>16?g.name.slice(0,14)+'…':g.name,
      stateCode:g.stateCode,city:g.agencyObj?.city,county:g.agencyObj?.county,
      agencyObj:g.agencyObj,hasAgencies:true,drillable:g.drillable,...aggregate(g.accounts)
    }));
    const sorted=sortRegionalRows(addTerritoryRanks(rows),sortBy);
    const overall=aggregate(scoped);
    return {
      chartData:limitCount===-1?sorted:sorted.slice(0,limitCount),
      regionalStats:{avgScore:overall.score,totalAccounts:scoped.length,totalPipeline:overall.pipelineValue,
        modelCount:overall.modelCount,scoreCount:overall.scoreCount,topLeadName:overall.topAccountName??'Not reported',
        topLeadScore:overall.peakScore,primaryCompetitor:overall.fleetBrand??'Not reported',
        clinicalAcuity:overall.clinicalAcuity,fleetObsolescence:overall.fleetObsolescence,
        budgetGrant:overall.budgetGrant,softwareWhitespace:overall.softwareWhitespace},
      scopeTitle:normalizedCounty!=='all'?(selected?.countyName??'County not resolved')+' account breakdown'
        :normalizedState!=='all'?(ALL_50_STATES_SUMMARIES[normalizedState]?.state??'State not resolved')+' county breakdown'
        :'Nationwide state-by-state PulseIQ estimates',
      scopeSubtitle:normalizedCounty!=='all'&&!selected?'Select an unambiguous state and county; no substitute geography is used'
        :'Selected account population only; unassigned geography is kept separate'
    };
  }, [effectiveAgencies, normalizedState, normalizedCounty, categoryFilter, limitCount, sortBy, weights]);

  // Compare the same selected account factors with their active weight ceilings.
  // These ceilings are not an empirical national benchmark.
  const radarData = useMemo(() => {
    if (!regionalStats.scoreCount) return [];
    const weightsByFactor=Object.fromEntries(getPulseIqWeightDetails(weights).factors.map(f=>[f.key,f.weightPct])) as Record<'fleet'|'clinical'|'grant'|'software',number>;
    return [
      {pillar:'Clinical call volume',score:regionalStats.clinicalAcuity,benchmark:weightsByFactor.clinical,fullMark:weightsByFactor.clinical},
      {pillar:'Fleet replacement pressure',score:regionalStats.fleetObsolescence,benchmark:weightsByFactor.fleet,fullMark:weightsByFactor.fleet},
      {pillar:'Grant readiness',score:regionalStats.budgetGrant,benchmark:weightsByFactor.grant,fullMark:weightsByFactor.grant},
      {pillar:'Software whitespace',score:regionalStats.softwareWhitespace,benchmark:weightsByFactor.software,fullMark:weightsByFactor.software}
    ];
  }, [regionalStats, weights]);

  // List of all 50 states + DC for interactive dropdown selection
  const allStatesList = useMemo(() => {
    return Object.entries(ALL_50_STATES_SUMMARIES).map(([code, s]) => ({
      code,
      name: s.state,
      label: `${code} - ${s.state}`
    })).sort((a, b) => a.name.localeCompare(b.name));
  }, []);

  // Counties in the currently selected state
  const inStateCountiesList = useMemo(() => {
    if (!normalizedState || normalizedState === 'all') return [];
    return territoryEngine.getCountiesForState(normalizedState.toUpperCase()).map(c => c.countyName).sort();
  }, [normalizedState]);

  // Handle bar click with full drill-down (Nationwide -> State -> County -> Agency)
  const handleBarClick = (data: any) => {
    if (!data || data.drillable === false) return;
    if (data.agencyObj && onSelectAgency) {
      onSelectAgency(data.agencyObj);
      return;
    }
    if (normalizedCounty !== 'all' && data.agencyObj && onSelectAgency) {
      onSelectAgency(data.agencyObj);
      return;
    }
    if (normalizedCounty === 'all' && normalizedState !== 'all' && data.fullName && onSelectCounty) {
      onSelectCounty(data.fullName);
      return;
    }
    if (normalizedState === 'all' && data.stateCode && onSelectState) {
      onSelectState(data.stateCode);
      if (onSelectCounty) onSelectCounty('all');
    }
  };

  // Custom high-contrast tooltip adhering strictly to unified light/dark theme & institutional palette
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const item = payload[0].payload;
      return (
        <div
          className="box-border min-w-0 max-w-full break-words bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-xl text-xs space-y-1.5 pointer-events-none select-none"
          style={{ maxWidth: 'min(20rem, calc(100vw - 8rem))', overflowWrap: 'anywhere' }}
        >
          <div className="flex min-w-0 items-start justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-1.5">
            <span className="min-w-0 flex-1 break-words font-semibold text-slate-900 dark:text-white text-sm tracking-[-0.01em]">{item.fullName || label}</span>
            <span className="shrink-0 tabular-nums text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#1E3A8A] dark:text-blue-400">
              PulseIQ estimate: {item.score ?? 'Not reported'}
            </span>
          </div>

          <div className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed tabular-nums">
            {item.hasAgencies === false && (
              <div className="mb-1 text-amber-700 dark:text-amber-300">
                No matched accounts.
              </div>
            )}
            {item.territoryRank && (
              <div className="font-semibold text-sky-800 dark:text-sky-300">
                Territory rank: #{item.territoryRank.rank} of {item.territoryRank.total} · Top {item.territoryRank.topPercent}%
                {item.territoryRank.tiedCount > 1 && ` · Tied with ${item.territoryRank.tiedCount - 1}`}
              </div>
            )}
            {item.city && <div><strong>City:</strong> {item.city}, {item.stateCode}</div>}
            {item.county && <div><strong>County:</strong> {item.county}</div>}
            {item.topAccountName && <div><strong>Top Lead:</strong> {item.topAccountName}</div>}
            {item.fleetBrand && <div><strong>Installed Fleet:</strong> {item.fleetBrand} (<span className="tabular-nums font-semibold">{item.fleetAge === null ? 'age not reported' : item.fleetAge.toFixed(1)+' yrs'}</span>)</div>}
            {item.pipelineFormatted && <div><strong>Documented model subtotal:</strong> <span className="tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">{item.pipelineFormatted}</span> · {item.modelCount}/{item.accountCount} accounts modeled; not a qualified opportunity.</div>}
          </div>

          {/* PulseIQ score contribution details */}
          <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 space-y-1 tabular-nums text-[10px]">
            <PulseIqRegionalTooltipFactors
              values={item}
              weights={weights}
            />
            <div className="pt-1 text-slate-500 dark:text-slate-400">
              Local claim data is excluded from PulseIQ.
            </div>
          </div>

          <div className="text-[9px] text-slate-500 dark:text-slate-400 font-mono pt-1">
            Click bar to drill down into this {normalizedCounty !== 'all' ? 'agency' : normalizedState !== 'all' ? 'county' : 'state'}
          </div>
        </div>
      );
    }
    return null;
  };

  // Format X-axis tick labels cleanly to prevent clipping
  const formatXAxisLabel = (val: string, index: number) => {
    const entry = chartData[index];
    if (!entry) return val;
    if (normalizedCounty !== 'all' || normalizedState !== 'all') {
      return entry.name?.length > 16 ? `${entry.name.slice(0, 14)}…` : (entry.name || val);
    }
    // Nationwide state comparison
    if (limitCount === 8 || limitCount === 12) {
      return `${entry.shortName} · ${entry.name.slice(0, 10)}`;
    }
    return entry.shortName || val;
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-5 transition-colors w-full max-w-full overflow-hidden">
      
      {/* Header & Quick Filter Strip */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-950/60 border border-sky-300 dark:border-sky-800 text-sky-700 dark:text-sky-400 flex items-center justify-center font-bold shadow-2xs">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase font-bold text-sky-700 dark:text-sky-400 tracking-wider bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 px-2 py-0.5 rounded">
                  Recharts Analytics
                </span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {normalizedCounty !== 'all' ? `County Scope: ${normalizedCounty}` : normalizedState !== 'all' ? `State Scope: ${ALL_50_STATES_SUMMARIES[normalizedState.toUpperCase()]?.state || normalizedState}` : 'National Scope (50 States + DC)'}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-[-0.02em]">
                  {scopeTitle}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowUnderstandingModal(true)}
                  className="p-1 rounded-lg text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/50 transition-colors cursor-pointer"
                  title="Understanding PulseIQ Scoring Methodology"
                  aria-label="Understanding PulseIQ Scoring Methodology"
                >
                  <Info className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
          <p className="text-xs text-slate-700 dark:text-slate-300 mt-1 max-w-2xl leading-relaxed">
            {scopeSubtitle}. PulseIQ uses fleet condition, clinical call volume, grant readiness, and software status. Demographics and local claim data are excluded; imported claim evidence remains available separately for review.
          </p>
        </div>

        {/* View Mode Segmented Controls */}
        <div className="flex flex-wrap items-center gap-2">
          
          {/* Mode Switcher */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">
            <button
              onClick={() => setChartMode('stacked_breakdown')}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                chartMode === 'stacked_breakdown'
                  ? 'bg-[#0F172A] dark:bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Stacked PulseIQ factor contributions"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Factor Breakdown</span>
            </button>

            <button
              onClick={() => setChartMode('benchmark')}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                chartMode === 'benchmark'
                  ? 'bg-[#0F172A] dark:bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="PulseIQ Score vs Territory Benchmark"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Benchmark Bars</span>
            </button>

            <button
              onClick={() => setChartMode('radar')}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                chartMode === 'radar'
                  ? 'bg-[#0F172A] dark:bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="5-Axis Radar Diagnostic Profile"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Radar Profile</span>
            </button>

            <button
              onClick={() => setChartMode('pipeline')}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                chartMode === 'pipeline'
                  ? 'bg-[#0F172A] dark:bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Documented planning model vs PulseIQ"
            >
              <DollarSign className="w-3.5 h-3.5" />
              <span>Score vs model</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowUnderstandingModal(true)}
              className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-900 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Understanding PulseIQ Methodology, Calculation & Prioritization"
            >
              <Info className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Understanding PulseIQ</span>
            </button>

            {onOpenWeightsModal && (
              <button
                type="button"
                onClick={onOpenWeightsModal}
                className="px-3 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Calibrate PulseIQ scoring weights"
              >
                <Sliders className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                <span>Calibrate Weights</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* KPI Highlight Strip (1px Hairline Institutional Ledger Grid) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden text-xs">
        
        <div className="bg-white dark:bg-slate-900 p-4 space-y-1">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Mean account PulseIQ estimate</div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
              {regionalStats.avgScore ?? 'Not reported'}
            </span>
            <span className="text-xs tabular-nums text-[#1E3A8A] dark:text-blue-400 font-medium">
              / 100
            </span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed tabular-nums">
            {regionalStats.scoreCount}/{regionalStats.totalAccounts.toLocaleString()} selected accounts scored
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 space-y-1">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Highest available estimate</div>
          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate" title={regionalStats.topLeadName}>
            {regionalStats.topLeadName}
          </div>
          <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium leading-relaxed flex items-center gap-1">
            <span>Research prioritization, not qualification</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 space-y-1">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Documented model subtotal</div>
          <div className="text-xl sm:text-2xl font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {formatCurrency(regionalStats.totalPipeline,{fallback:'Not reported'})}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            {regionalStats.modelCount}/{regionalStats.totalAccounts} modeled · qualified dollar pipeline not recorded
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 space-y-1">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Most common reported monitor brand</div>
          <div className="text-sm font-semibold text-amber-700 dark:text-amber-400 truncate">
            {regionalStats.primaryCompetitor}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed tabular-nums">
            Selected accounts with mapped fleet evidence
          </div>
        </div>

      </div>

      {/* Interactive Geography Selector & Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-1 pb-1 border-y border-slate-100 dark:border-slate-800">
        
        {/* Left: State & County Selectors + Breadcrumb Reset */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">State:</span>
            <select
              value={normalizedState}
              onChange={(e) => {
                const val = e.target.value;
                if (onSelectState) onSelectState(val);
                if (onSelectCounty) onSelectCounty('all');
              }}
              className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-800 dark:text-white font-medium focus:outline-none focus:border-sky-500 shadow-2xs cursor-pointer"
            >
              <option value="all">All 50 States (National Comparison)</option>
              {allStatesList.map(st => (
                <option key={st.code} value={st.code}>{st.code} - {st.name}</option>
              ))}
            </select>
          </div>

          {/* County Selector (Visible when a State is chosen) */}
          {normalizedState !== 'all' && (
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">County:</span>
              <select
                value={normalizedCounty}
                onChange={(e) => {
                  const val = e.target.value;
                  if (onSelectCounty) onSelectCounty(val);
                }}
                className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-800 dark:text-white font-semibold focus:outline-none focus:border-sky-500 shadow-2xs cursor-pointer max-w-[180px]"
              >
                <option value="all">All Counties in {ALL_50_STATES_SUMMARIES[normalizedState.toUpperCase()]?.state || normalizedState}</option>
                {inStateCountiesList.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          )}

          {/* Reset Filter Button */}
          {(normalizedState !== 'all' || normalizedCounty !== 'all') && (
            <button
              onClick={() => {
                if (onSelectState) onSelectState('all');
                if (onSelectCounty) onSelectCounty('all');
              }}
              className="px-2 py-1 text-[11px] text-sky-700 dark:text-sky-300 hover:text-sky-900 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 border border-sky-200 dark:border-sky-800 rounded-lg font-semibold flex items-center gap-1 cursor-pointer transition-colors"
              title="Reset to Nationwide comparison"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset to National</span>
            </button>
          )}
        </div>

        {/* Right: Category, Sort & Limit Controls */}
        <div className="flex flex-wrap items-center gap-2">
          
          {/* Category Pill Filters */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => setCategoryFilter('all')}
              className={`px-2 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                categoryFilter === 'all'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All
            </button>

            <button
              onClick={() => setCategoryFilter('ems')}
              className={`px-2 py-1 rounded-md text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                categoryFilter === 'ems'
                  ? 'bg-sky-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Siren className="w-3 h-3" />
              <span>EMS</span>
            </button>

            <button
              onClick={() => setCategoryFilter('fire')}
              className={`px-2 py-1 rounded-md text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                categoryFilter === 'fire'
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Flame className="w-3 h-3" />
              <span>Fire</span>
            </button>
          </div>

          {/* Sort Selector */}
          <div className="flex items-center gap-1">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-800 dark:text-white font-semibold focus:outline-none focus:border-sky-500 shadow-2xs cursor-pointer"
            >
              <option value="score">PulseIQ Score (Highest)</option>
              <option value="value">Documented model value ($)</option>
              <option value="fleetAge">Installed Fleet Age</option>
              <option value="name">Alphabetical (A–Z)</option>
            </select>
          </div>

          {/* Quantity Limit Selector */}
          <div className="flex items-center gap-1">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Show:</span>
            <select
              value={limitCount}
              onChange={(e) => setLimitCount(Number(e.target.value))}
              className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-800 dark:text-white font-semibold focus:outline-none focus:border-sky-500 shadow-2xs cursor-pointer"
            >
              <option value={8}>Top 8</option>
              <option value={12}>Top 12</option>
              <option value={20}>Top 20</option>
              <option value={-1}>All in Scope</option>
            </select>
          </div>

        </div>

      </div>

      {!chartData.length && <p role="status" className="text-sm text-slate-500">No accounts match the selected geography and scope. No substitute estimates are generated.</p>}
      {/* Main Chart Rendering Container */}
      <div className="w-full min-w-0 overflow-hidden h-[460px] sm:h-[500px] pt-2">
        
        {/* MODE 1: Active PulseIQ factor breakdown */}
        {chartMode === 'stacked_breakdown' && (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 20, right: 25, left: 10, bottom: 55 }}
              onClick={(e: any) => {
                if (e && e.activePayload && e.activePayload[0]) {
                  handleBarClick(e.activePayload[0].payload);
                }
              }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="axisLabel"
                stroke="#64748b"
                fontSize={limitCount > 20 || limitCount === -1 ? 9.5 : 11}
                fontWeight={600}
                tickLine={false}
                interval={0}
                angle={normalizedState === 'all' && (limitCount > 12 || limitCount === -1) ? 0 : -35}
                textAnchor={normalizedState === 'all' && (limitCount > 12 || limitCount === -1) ? "middle" : "end"}
                height={55}
              />
              <YAxis
                stroke="#64748b"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                domain={[0, 100]}
                tickFormatter={(val) => `${val} pt`}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(2, 132, 199, 0.06)' }} />
              <Legend
                wrapperStyle={{ paddingTop: '10px', fontSize: '11px' }}
                iconType="circle"
                iconSize={8}
              />
              <ReferenceLine y={85} stroke="#1E3A8A" strokeDasharray="4 4" label={{ value: 'Priority Tier (85 pts)', position: 'insideTopRight', fill: '#1E3A8A', fontSize: 10, fontWeight: 'bold' }} />
              
              {/* 5 Stacked Pillars with Harmonious Clinical Palette */}
              <Bar dataKey="clinicalAcuity" name="Clinical acuity (weighted points)" stackId="a" fill="#1E3A8A" radius={[0, 0, 0, 0]} cursor="pointer" />
              <Bar dataKey="fleetObsolescence" name="Fleet pressure (weighted points)" stackId="a" fill="#2563EB" radius={[0, 0, 0, 0]} cursor="pointer" />
              <Bar dataKey="softwareWhitespace" name="Software whitespace (weighted points)" stackId="a" fill="#60A5FA" radius={[0, 0, 0, 0]} cursor="pointer" />
              <Bar dataKey="budgetGrant" name="Grant readiness (weighted points)" stackId="a" fill="#059669" radius={[4, 4, 0, 0]} cursor="pointer" />
            </BarChart>
          </ResponsiveContainer>
        )}

        {/* MODE 2: PulseIQ Score vs Benchmark Composed Bar Chart */}
        {chartMode === 'benchmark' && (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={chartData}
              margin={{ top: 20, right: 25, left: 10, bottom: 55 }}
              onClick={(e: any) => {
                if (e && e.activePayload && e.activePayload[0]) {
                  handleBarClick(e.activePayload[0].payload);
                }
              }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="axisLabel"
                stroke="#64748b"
                fontSize={limitCount > 20 || limitCount === -1 ? 9.5 : 11}
                fontWeight={600}
                tickLine={false}
                interval={0}
                angle={normalizedState === 'all' && (limitCount > 12 || limitCount === -1) ? 0 : -35}
                textAnchor={normalizedState === 'all' && (limitCount > 12 || limitCount === -1) ? "middle" : "end"}
                height={55}
              />
              <YAxis
                stroke="#64748b"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                domain={[0, 100]}
                tickFormatter={(val) => `${val} pt`}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(2, 132, 199, 0.06)' }} />
              <Legend wrapperStyle={{ paddingTop: '10px', fontSize: '11px' }} iconType="circle" iconSize={8} />
              {regionalStats.avgScore !== null && <ReferenceLine y={regionalStats.avgScore} stroke="#d97706" strokeWidth={1.5} label={{ value: `Territory Mean (${regionalStats.avgScore} pts)`, position: 'insideTopLeft', fill: '#d97706', fontSize: 10, fontWeight: 'bold' }} />}
              
              <Bar dataKey="score" name="PulseIQ Score (Average / Account)" fill="#1E3A8A" radius={[4, 4, 0, 0]} cursor="pointer">
                {chartData.map((entry, index) => (
                  <Cell 
                    key={`cell-${index}`} 
                    fill={(entry.score ?? -1) >= 82 ? '#1E3A8A' : (entry.score ?? -1) >= 74 ? '#2563EB' : '#64748B'} 
                  />
                ))}
              </Bar>

              {chartData[0]?.peakScore && (
                <Line
                  type="monotone"
                  dataKey="peakScore"
                  name="Top Account Score in Region"
                  stroke="#059669"
                  strokeWidth={2}
                  dot={{ r: 4, fill: '#059669' }}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        )}

        {/* MODE 3: PulseIQ factor comparison */}
        {chartMode === 'radar' && (
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="75%" data={radarData}>
              <PolarGrid stroke="#cbd5e1" />
              <PolarAngleAxis dataKey="pillar" stroke="#334155" fontSize={11} fontWeight={600} />
              <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#64748b" fontSize={10} />
              <Tooltip 
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const d = payload[0].payload;
                    return (
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 shadow-md text-xs font-mono tabular-nums">
                        <div className="font-bold text-slate-900 dark:text-white">{d.pillar}</div>
                        <div className="text-[#1E3A8A] dark:text-blue-400 font-bold mt-1 tabular-nums">Regional Average: {d.score} / {d.fullMark} pts</div>
                        <div className="text-slate-600 dark:text-slate-400 tabular-nums">Active weight ceiling: {d.benchmark} / {d.fullMark} pts</div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Legend wrapperStyle={{ paddingTop: '10px', fontSize: '11px' }} />
              <Radar
                name="Current Region Score Profile"
                dataKey="score"
                stroke="#1E3A8A"
                fill="#1E3A8A"
                fillOpacity={0.35}
                strokeWidth={2}
              />
              <Radar
                name="Active weight ceiling"
                dataKey="benchmark"
                stroke="#64748B"
                fill="#64748B"
                fillOpacity={0.15}
                strokeDasharray="4 4"
                strokeWidth={1.5}
              />
            </RadarChart>
          </ResponsiveContainer>
        )}

        {/* MODE 4: Score vs Addressable Pipeline Composed Chart */}
        {chartMode === 'pipeline' && (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={chartData}
              margin={{ top: 20, right: 30, left: 10, bottom: 55 }}
              onClick={(e: any) => {
                if (e && e.activePayload && e.activePayload[0]) {
                  handleBarClick(e.activePayload[0].payload);
                }
              }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="axisLabel"
                stroke="#64748b"
                fontSize={limitCount > 20 || limitCount === -1 ? 9.5 : 11}
                fontWeight={600}
                tickLine={false}
                interval={0}
                angle={normalizedState === 'all' && (limitCount > 12 || limitCount === -1) ? 0 : -35}
                textAnchor={normalizedState === 'all' && (limitCount > 12 || limitCount === -1) ? "middle" : "end"}
                height={55}
              />
              {/* Left Y Axis: PulseIQ Score */}
              <YAxis
                yAxisId="left"
                stroke="#1E3A8A"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                domain={[0, 100]}
                tickFormatter={(val) => `${val} pt`}
              />
              {/* Right Y Axis: Pipeline Value */}
              <YAxis
                yAxisId="right"
                orientation="right"
                stroke="#059669"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={(val) => `$${val >= 1000000 ? (val / 1000000).toFixed(1) + 'M' : (val / 1000).toFixed(0) + 'K'}`}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(30, 58, 138, 0.06)' }} />
              <Legend wrapperStyle={{ paddingTop: '10px', fontSize: '11px' }} iconType="circle" iconSize={8} />
              
              <Bar
                yAxisId="left"
                dataKey="score"
                name="PulseIQ Score (0–100)"
                fill="#1E3A8A"
                radius={[4, 4, 0, 0]}
                cursor="pointer"
              />
              
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="pipelineValue"
                name="Documented planning model ($)"
                stroke="#059669"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#059669' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}

      </div>

      {/* Chart Footer with Interactive Drill-Down Breadcrumb Action */}
      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-800 dark:text-slate-200">Direct Navigation:</span>
          {normalizedCounty !== 'all' ? (
            <div className="flex items-center gap-1.5 font-mono text-[11px]">
              <button
                onClick={() => onSelectCounty && onSelectCounty('all')}
                className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#1E3A8A] dark:text-blue-400 font-bold border border-slate-200 dark:border-slate-700 transition-colors"
              >
                &larr; Return to {normalizedState !== 'all' ? normalizedState : 'State'} County Overview
              </button>
            </div>
          ) : normalizedState !== 'all' ? (
            <div className="flex items-center gap-1.5 font-mono text-[11px]">
              <span className="text-slate-500">Click any county bar above or</span>
              <button
                onClick={() => onSelectState && onSelectState('all')}
                className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#1E3A8A] dark:text-blue-400 font-bold border border-slate-200 dark:border-slate-700 transition-colors"
              >
                &larr; View All 50 States
              </button>
            </div>
          ) : (
            <span className="text-slate-500 font-mono text-[11px]">
              Click any state bar above to zoom into its counties
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-[10px] text-slate-600 dark:text-slate-400">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#1E3A8A]"></span>
            <span>Clinical call volume</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#2563EB]"></span>
            <span>Fleet replacement pressure</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#60A5FA]"></span>
            <span>Software whitespace</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#059669]"></span>
            <span>Grant readiness</span>
          </span>
        </div>
      </div>

      {/* Understanding PulseIQ Modal */}
      <UnderstandingPulseIqModal
        isOpen={showUnderstandingModal}
        onClose={() => setShowUnderstandingModal(false)}
        onOpenWeightsModal={onOpenWeightsModal}
        weights={weights}
      />
    </div>
  );
};
