import { matchesAgencyScope } from '../utils/providerRecordTrust';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Agency,
  LeadStage,
  PredictiveWeights,
  SyncOutboxItem
} from '../types';
import { 
  Phone, 
  Navigation, 
  Car, 
  Clock, 
  CheckCircle2, 
  Award, 
  Search, 
  Sparkles, 
  MapPin, 
  ChevronRight, 
  ChevronDown,
  Building2, 
  Radio, 
  Wifi, 
  WifiOff, 
  ExternalLink, 
  SlidersHorizontal,
  Flame,
  Siren,
  Layers,
  ArrowUpRight,
  RotateCcw,
  Scale,
  Activity
} from 'lucide-react';
import { DealStoryBriefingView } from './DealStoryBriefingView';
import { CompetitiveBattlecardView } from './CompetitiveBattlecardView';
import { MobileDashboardPulseIqScore } from './PulseIqSurfaceDisplays';
import { PulseIqScoreExplainerHub } from './PulseIqScoreExplainerHub';
import { formatCurrency } from '../utils/formatters';
import { hasAgencyContractEvidence } from '../data/agencyFactEvidence';
import { availableTerritoryScore, criticalTerritoryAccount, documentedPlanningEstimate, reportedContractDays, reportedMonitorFleet, selectedTerritoryAccounts, summarizeKnownNumbers } from '../utils/territoryCommercialValues';

interface ZollMobileDashboardProps {
  agencies: Agency[];
  onSelectAgency: (agency: Agency) => void;
  onUpdateStage: (agencyId: string, stage: LeadStage) => void;
  onNavigateTab: (tab: string) => void;
  isOnline: boolean;
  toggleNetwork: () => void;
  outbox: SyncOutboxItem[];
  weights?: PredictiveWeights;
}

export const ZollMobileDashboard: React.FC<ZollMobileDashboardProps> = ({
  agencies,
  onSelectAgency,
  onUpdateStage,
  onNavigateTab,
  isOnline,
  toggleNetwork,
  outbox,
  weights
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'critical' | 'high_priority' | 'day_route' | 'ems' | 'fire'>('all');
  const [activeGeoTab, setActiveGeoTab] = useState<'cluster' | 'market_share' | 'transit'>('cluster');
  const [mobileClarityDrawer, setMobileClarityDrawer] = useState<Record<string, 'deal_story' | 'battlecard' | 'score_explainer' | null>>({});
  const [visibleCardCount, setVisibleCardCount] = useState<number>(24);

  const selectedAccounts = useMemo(()=>selectedTerritoryAccounts(agencies),[agencies]);
  // The existing working pipeline has stage/evidence but no monetary amount.
  // A documented population model is displayed separately, never as qualified pipeline.
  const territoryStats = useMemo(() => {
    const dayRoute = selectedAccounts.filter(a => a.inDayRoute);
    const critical = selectedAccounts.filter(a => criticalTerritoryAccount(a,weights));
    const highPriority = selectedAccounts.filter(a => (availableTerritoryScore(a,weights) ?? -1) >= 80);
    const model = summarizeKnownNumbers(selectedAccounts.map(documentedPlanningEstimate));
    const fleets = selectedAccounts.map(reportedMonitorFleet);
    const units = summarizeKnownNumbers(fleets.map(f=>f.units));
    const percent = (vendor:string) => units.value !== null && units.value > 0
      ? Math.round(100*fleets.filter(f=>f.vendor===vendor).reduce((n,f)=>n+(f.units??0),0)/units.value) : null;
    return {total:selectedAccounts.length,dayRouteCount:dayRoute.length,criticalCount:critical.length,
      highPriorityCount:highPriority.length,totalPipelineValue:model.value,modelCount:model.knownCount,
      competitorUnits:units.value,unitCount:units.knownCount,
      strykerPct:percent('Stryker / Physio-Control'),philipsPct:percent('Philips'),zollPct:percent('ZOLL')};
  }, [selectedAccounts,weights]);

  // Filtered & Ranked Leads
  const filteredAgencies = useMemo(() => {
    return selectedAccounts
      .filter(agency => {
        if (!agency) return false;
        // Query search
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchName = (agency.name || '').toLowerCase().includes(q);
          const matchCity = (agency.city || '').toLowerCase().includes(q);
          const matchCounty = (agency.county || '').toLowerCase().includes(q);
          const matchState = (agency.stateCode || '').toLowerCase().includes(q);
          const matchChief = (agency.keyContacts || []).some(c => (c?.name || '').toLowerCase().includes(q));
          if (!matchName && !matchCity && !matchCounty && !matchState && !matchChief) return false;
        }

        // Category / Filter Mode
        if (filterMode === 'critical') {
          return criticalTerritoryAccount(agency,weights);
        }
        if (filterMode === 'high_priority') {
          return (availableTerritoryScore(agency,weights) ?? -1) >= 80;
        }
        if (filterMode === 'day_route') {
          return !!agency.inDayRoute;
        }
        if (filterMode === 'ems') {
          return matchesAgencyScope(agency, 'ems');
        }
        if (filterMode === 'fire') {
          return matchesAgencyScope(agency, 'fire');
        }
        return true;
      })
      .sort((a,b)=>(availableTerritoryScore(b,weights)??-1)-(availableTerritoryScore(a,weights)??-1));
  }, [selectedAccounts, searchQuery, filterMode,weights]);

  // Stage Progression Options
  const stages: LeadStage[] = [
    'Target Lead',
    'Contacted / Intro',
    'Demo Scheduled',
    'Clinical Evaluation Trial',
    'Executive Presentation',
    'RFP / Quoting',
    'Contract Won'
  ];

  return (
    <div className="workspace-view-container field-work-workspace field-dashboard-workspace min-w-0 w-full pb-12 transition-colors duration-200" data-testid="workspace-field-dashboard">
      
      {/* 1. MINIMALIST EXECUTIVE FIELD COCKPIT HEADER */}
      <motion.div 
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="rounded-2xl border bg-white dark:bg-slate-900/90 border-[#E5E4DF] dark:border-slate-800 p-4 sm:p-5 shadow-xs backdrop-blur-md"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          
          {/* Identity & Status */}
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-10 h-10 rounded-xl bg-[#0F172A] dark:bg-slate-800 flex items-center justify-center text-white font-bold text-sm tracking-tight border border-slate-700 shadow-xs">
                ZOLL
              </div>
              <span className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-slate-900 ${
                isOnline ? 'bg-emerald-500' : 'bg-amber-500'
              }`} />
            </div>

            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Field Account Management</span>
                <span aria-hidden="true">·</span>
                <span className="font-medium">{isOnline ? 'Cloud Synced' : 'Offline Field'}</span>
              </div>
              <h1 className="text-lg font-bold text-[#0F172A] dark:text-slate-100 tracking-tight">
                Territory Executive Operations <span className="text-xs font-normal text-slate-500 dark:text-slate-400">(Emergency Medical Systems)</span>
              </h1>
            </div>
          </div>

          {/* Quick action */}
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <motion.button
              whileTap={{ scale: 0.95 }}
              type="button"
              onClick={() => onNavigateTab('field')}
              className="h-9 px-3 rounded-xl bg-[#047857] hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all"
            >
              <Car className="w-3.5 h-3.5 text-emerald-200" />
              <span>
                {territoryStats.dayRouteCount > 0
                  ? `Manage route (${territoryStats.dayRouteCount})`
                  : 'Open Routes & notes'}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 opacity-80" />
            </motion.button>
          </div>
        </div>

        {/* Executive KPI Overview Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4 pt-3.5 border-t border-slate-200/80 dark:border-slate-800">
          <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
              Active accounts
            </span>
            <span className="text-2xl font-[650] text-[#0F172A] dark:text-slate-100 tabular-nums block mt-0.5">
              {territoryStats.total}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 block font-normal mt-0.5">
              100% verified CRM
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
              Expiring contracts (&le;90d)
            </span>
            <span className="text-2xl font-[650] text-rose-700 dark:text-rose-400 tabular-nums block mt-0.5">
              {territoryStats.criticalCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 block mt-0.5">
              Urgent renewal window
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
              Documented model subtotal
            </span>
            <span className="text-2xl font-[650] text-[#1D4ED8] dark:text-blue-400 tabular-nums block mt-0.5">
              {formatCurrency(territoryStats.totalPipelineValue,{fallback:'Not reported'})}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 block mt-0.5">
              {territoryStats.modelCount}/{territoryStats.total} modeled · not qualified pipeline
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
              Today's field stops
            </span>
            <span className="text-2xl font-[650] text-emerald-700 dark:text-emerald-400 tabular-nums block mt-0.5">
              {territoryStats.dayRouteCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 block mt-0.5">
              {territoryStats.dayRouteCount > 0 ? 'Ready for navigation' : 'Tap to add station'}
            </span>
          </div>
        </div>
      </motion.div>

      {/* 3. REAL-TIME GEOGRAPHIC DATA INSIGHTS WIDGET */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.05 }}
        className="rounded-2xl border bg-white dark:bg-slate-900 border-[#E5E4DF] dark:border-slate-800 p-4 sm:p-5 shadow-xs"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div>
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-[#1E3A8A] dark:text-blue-400 animate-pulse" />
              <span className="text-[12px] font-semibold text-[#1E3A8A] dark:text-blue-400">
                Real-Time Geographic Intelligence
              </span>
            </div>
            <h2 className="text-base font-bold text-[#111827] dark:text-slate-100 mt-0.5">
              Territorial Market Insights &amp; Fleet Acuity
            </h2>
          </div>

          {/* Sub-tabs for Geo Insights */}
          <div className="flex items-center gap-1 bg-[#F1EFEA] dark:bg-slate-800 p-1 rounded-xl border border-[#E5E4DF] dark:border-slate-700 self-start sm:self-auto text-xs font-semibold">
            <button
              onClick={() => setActiveGeoTab('cluster')}
              className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                activeGeoTab === 'cluster'
                  ? 'bg-white dark:bg-slate-700 text-[#111827] dark:text-white shadow-2xs font-bold'
                  : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827]'
              }`}
            >
              Clusters &amp; Densities
            </button>
            <button
              onClick={() => setActiveGeoTab('market_share')}
              className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                activeGeoTab === 'market_share'
                  ? 'bg-white dark:bg-slate-700 text-[#111827] dark:text-white shadow-2xs font-bold'
                  : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827]'
              }`}
            >
              Vendor Share
            </button>
            <button
              onClick={() => setActiveGeoTab('transit')}
              className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                activeGeoTab === 'transit'
                  ? 'bg-white dark:bg-slate-700 text-[#111827] dark:text-white shadow-2xs font-bold'
                  : 'text-[#6B7280] dark:text-slate-400 hover:text-[#111827]'
              }`}
            >
              Cath Lab Transit
            </button>
          </div>
        </div>

        {/* Tab Content with Motion */}
        <AnimatePresence mode="wait">
          {activeGeoTab === 'cluster' && (
            <motion.div
              key="cluster"
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 md:grid-cols-3 gap-3"
            >
              <div className="p-3 rounded-xl bg-[#F8F7F4] dark:bg-slate-800/60 border border-[#E5E4DF] dark:border-slate-800">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-[#111827] dark:text-slate-200">Metro High-Volume Cluster</span>
                  <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium bg-emerald-50 dark:bg-emerald-950/80 px-2 py-0.5 rounded-md">
                    High priority
                  </span>
                </div>
                <div className="text-xl font-[650] text-[#1E3A8A] dark:text-blue-400 tabular-nums">
                  18 agencies
                </div>
                <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-1">
                  Avg 6.2 miles between stations. Optimal for clustered on-site clinical demonstrations and trade-in presentations.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#F8F7F4] dark:bg-slate-800/60 border border-[#E5E4DF] dark:border-slate-800">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-[#111827] dark:text-slate-200">Suburban / County Districts</span>
                  <span className="text-xs text-amber-700 dark:text-amber-400 font-medium bg-amber-50 dark:bg-amber-950/80 px-2 py-0.5 rounded-md">
                    Expiring 2026/27
                  </span>
                </div>
                <div className="text-xl font-[650] text-[#111827] dark:text-slate-200 tabular-nums">
                  24 agencies
                </div>
                <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-1">
                  Higher Medicare transport volumes. 14 agencies currently navigating CMS GADCS cost collection audits.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#F8F7F4] dark:bg-slate-800/60 border border-[#E5E4DF] dark:border-slate-800">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-[#111827] dark:text-slate-200">Rural / Critical Access</span>
                  <span className="text-xs text-blue-700 dark:text-blue-400 font-medium bg-blue-50 dark:bg-blue-950/80 px-2 py-0.5 rounded-md">
                    AFG awarded
                  </span>
                </div>
                <div className="text-xl font-[650] text-emerald-700 dark:text-emerald-400 tabular-nums">
                  $480,000 awarded
                </div>
                <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-1">
                  Federal AFG grant funding secured by 4 volunteer &amp; combination fire districts for monitor upgrades.
                </p>
              </div>
            </motion.div>
          )}

          {activeGeoTab === 'market_share' && (
            <motion.div
              key="market_share"
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              transition={{ duration: 0.2 }}
              className="space-y-3 p-3 rounded-xl bg-[#F8F7F4] dark:bg-slate-800/60 border border-[#E5E4DF] dark:border-slate-800"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#111827] dark:text-slate-200">Territory Defibrillator Fleet Installed Base</span>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">Reported: {territoryStats.competitorUnits ?? 'Not reported'} monitor units · {territoryStats.unitCount}/{territoryStats.total} accounts</span>
              </div>

              {/* Stacked Percentage Bar */}
              <div className="h-4 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden flex shadow-inner">
                <div 
                  style={{ width: `${territoryStats.strykerPct ?? 0}%` }} 
                  className="bg-amber-500 transition-all duration-500 relative group cursor-pointer"
                  title={`Stryker: ${territoryStats.strykerPct === null ? 'Not reported' : territoryStats.strykerPct+'%'}`}
                />
                <div 
                  style={{ width: `${territoryStats.philipsPct ?? 0}%` }} 
                  className="bg-rose-500 transition-all duration-500 relative group cursor-pointer"
                  title={`Philips: ${territoryStats.philipsPct === null ? 'Not reported' : territoryStats.philipsPct+'%'}`}
                />
                <div 
                  style={{ width: `${territoryStats.zollPct ?? 0}%` }} 
                  className="bg-emerald-600 transition-all duration-500 relative group cursor-pointer"
                  title={`ZOLL Installed: ${territoryStats.zollPct === null ? 'Not reported' : territoryStats.zollPct+'%'}`}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
                  <span className="text-[#374151] dark:text-slate-300 font-medium">Stryker / Physio-Control ({territoryStats.strykerPct === null ? 'Not reported' : territoryStats.strykerPct+'%'})</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
                  <span className="text-[#374151] dark:text-slate-300 font-medium">Philips ({territoryStats.philipsPct === null ? 'Not reported' : territoryStats.philipsPct+'%'})</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 shrink-0" />
                  <span className="text-[#374151] dark:text-slate-300 font-medium">ZOLL ({territoryStats.zollPct === null ? 'Not reported' : territoryStats.zollPct+'%'})</span>
                </div>
              </div>
            </motion.div>
          )}

          {activeGeoTab === 'transit' && (
            <motion.div
              key="transit"
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              <div className="p-3 rounded-xl bg-[#F8F7F4] dark:bg-slate-800/60 border border-[#E5E4DF] dark:border-slate-800">
                <div className="text-[12px] font-medium text-[#6B7280] dark:text-slate-400">Average transport latency</div>
                <div className="text-xl font-semibold tabular-nums text-[#111827] dark:text-slate-100 mt-0.5">
                  14.8 minutes
                </div>
                <p className="text-[11px] text-[#374151] dark:text-slate-400 mt-1">
                  Long transit times make ZOLL Real BVM Help &amp; CPR dashboard continuous telemetry mission-critical.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[#F8F7F4] dark:bg-slate-800/60 border border-[#E5E4DF] dark:border-slate-800">
                <div className="text-[12px] font-medium text-[#6B7280] dark:text-slate-400">STEMI PCI Cath Lab distance</div>
                <div className="text-xl font-semibold tabular-nums text-[#047857] dark:text-emerald-400 mt-0.5">
                  18.2 miles avg
                </div>
                <p className="text-[11px] text-[#374151] dark:text-slate-400 mt-1">
                  Pre-hospital 12-lead transmission directly to hospital STEMI team saves an average of 22 minutes door-to-balloon.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Action Link to Full Heatmap View */}
        <div className="flex items-center justify-between mt-3 pt-3 border-t border-[#E5E4DF] dark:border-slate-800 text-xs">
          <span className="text-[#6B7280] dark:text-slate-400">
            View full county boundaries &amp; real-time GIS spatial demand map
          </span>
          <button
            onClick={() => onNavigateTab('gis')}
            className="text-[#1E3A8A] dark:text-blue-400 font-bold hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>Open GIS Heatmap</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </motion.div>

      {/* 4. PRIORITIZED LEADS FEED (MINIMALIST, INTUITIVE CARD STACK) */}
      <div className="space-y-3">
        
        {/* Search & Rapid Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {/* Search Box */}
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Quick search department, city, county, or Chief..."
              className="w-full h-10 pl-9 pr-4 rounded-xl bg-white dark:bg-slate-900 border border-[#E5E4DF] dark:border-slate-800 text-xs text-[#111827] dark:text-slate-100 placeholder-[#9CA3AF] focus:outline-hidden focus:border-[#1E3A8A] dark:focus:border-blue-500 transition-colors shadow-2xs"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#6B7280] hover:text-[#111827] cursor-pointer"
              >
                &times;
              </button>
            )}
          </div>

          <div className="text-xs tabular-nums text-[#6B7280] dark:text-slate-400 shrink-0 self-end sm:self-auto">
            Showing <span className="font-semibold text-[#111827] dark:text-slate-100">{filteredAgencies.length}</span> of {agencies.length} accounts
          </div>
        </div>

        {/* Minimalist Filter Pill Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar">
          {[
            { id: 'all', label: 'All Ranked', count: agencies.length },
            { id: 'critical', label: 'Critical (expiry or estimate 90+)', count: territoryStats.criticalCount },
            { id: 'high_priority', label: '⭐ PulseIQ estimate 80+', count: territoryStats.highPriorityCount },
            { id: 'day_route', label: `Today's route (${territoryStats.dayRouteCount})`, count: territoryStats.dayRouteCount },
            { id: 'ems', label: 'EMS Providers', count: agencies.filter(a => matchesAgencyScope(a, 'ems')).length },
            { id: 'fire', label: 'Fire Departments', count: agencies.filter(a => matchesAgencyScope(a, 'fire')).length }
          ].map((pill) => {
            const isActive = filterMode === pill.id;
            return (
              <button
                key={pill.id}
                onClick={() => setFilterMode(pill.id as any)}
                className={`px-3 py-1.5 rounded-xl font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-[#111827] dark:bg-blue-600 text-white shadow-2xs'
                    : 'bg-white dark:bg-slate-900 text-[#374151] dark:text-slate-300 border border-[#E5E4DF] dark:border-slate-800 hover:bg-[#F8F7F4] dark:hover:bg-slate-800'
                }`}
              >
                <span>{pill.label}</span>
              </button>
            );
          })}
        </div>

        {/* Lead Cards List with Staggered Motion */}
        <div className="space-y-3">
          {filteredAgencies.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E5E4DF] dark:border-slate-800 p-8 text-center bg-white dark:bg-slate-900">
              <Search className="w-8 h-8 text-[#9CA3AF] mx-auto mb-2 opacity-50" />
              <div className="text-sm font-bold text-[#111827] dark:text-slate-200">No accounts match this filter</div>
              <p className="text-xs text-[#6B7280] dark:text-slate-400 mt-1 max-w-sm mx-auto">
                Try switching filter pills or resetting your search term to see all territory accounts.
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setFilterMode('all');
                }}
                className="mt-3 px-3.5 py-1.5 rounded-lg bg-[#111827] dark:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            filteredAgencies.slice(0, visibleCardCount).map((agency, index) => {
              const chiefContact = agency.keyContacts.find(c => c.role.toLowerCase().includes('chief')) || agency.keyContacts[0];
              const contractDays = reportedContractDays(agency);
              const isUrgent = contractDays !== null && contractDays >= 0 && contractDays <= 90;
              const pulseScore = availableTerritoryScore(agency,weights);
              const fleet = reportedMonitorFleet(agency);

              return (
                <motion.div
                  key={agency.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: Math.min(index * 0.04, 0.4) }}
                  className={`rounded-2xl border transition-all duration-200 overflow-hidden shadow-xs ${
                    agency.inDayRoute
                      ? 'bg-emerald-50/30 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800'
                      : isUrgent
                        ? 'bg-white dark:bg-slate-900 border-amber-300/80 dark:border-amber-900/60'
                        : 'bg-white dark:bg-slate-900 border-[#E5E4DF] dark:border-slate-800'
                  }`}
                >
                  {/* Top Card Identity Bar */}
                  <div className="p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      
                      {/* Left: Score Badge & Identity */}
                      <div className="flex items-start gap-3 min-w-0">
                        {/* Polished Executive Score Badge */}
                        <div className="w-14 h-14 rounded-xl bg-[#0F172A] dark:bg-slate-800 text-white flex flex-col items-center justify-center font-bold shrink-0 border border-slate-700/80 shadow-xs">
                          <MobileDashboardPulseIqScore agencyId={agency.id} score={pulseScore} />
                        </div>

                        <div className="min-w-0">
                          {/* Clean unboxed metadata with typographic dot separators */}
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-1 font-medium">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {agency.providerCategory === 'FIRE' || (agency.agencyType || '').toLowerCase().includes('fire') ? 'Fire Department' : 'EMS Agency'}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span>{agency.city || ''}, {agency.stateCode || ''}</span>
                            {isUrgent && (
                              <>
                                <span aria-hidden="true" className="text-slate-300">·</span>
                                <span className="font-semibold text-amber-700 dark:text-amber-400">
                                  Contract ends in {contractDays}d
                                </span>
                              </>
                            )}
                            {agency.inDayRoute && (
                              <>
                                <span aria-hidden="true" className="text-slate-300">·</span>
                                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                  Today's Stop
                                </span>
                              </>
                            )}
                          </div>

                          <h3 
                            onClick={() => onSelectAgency(agency)}
                            className="text-base font-bold text-[#0F172A] dark:text-slate-100 hover:text-[#1D4ED8] dark:hover:text-blue-400 cursor-pointer transition-colors leading-snug"
                          >
                            {agency.name || 'Unnamed Agency'}
                          </h3>

                          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
                            <span className="truncate">{agency.address ? `${agency.address} · ` : ''}{agency.county || ''} County</span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Quick Stage Pill Selector */}
                      <div className="shrink-0">
                        <select
                          value={agency.zollOpportunity?.salesStage || 'Target Lead'}
                          onChange={(e) => onUpdateStage(agency.id, e.target.value as LeadStage)}
                          className="text-xs font-semibold px-2 py-1 rounded-lg bg-[#F8F7F4] dark:bg-slate-800 border border-[#E5E4DF] dark:border-slate-700 text-[#111827] dark:text-slate-200 focus:outline-hidden cursor-pointer"
                        >
                          {stages.map(st => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </div>

                    </div>

                    {/* Operational & Installed Base Quick Telemetry */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-3 pt-3 border-t border-[#E5E4DF] dark:border-slate-800/80 text-xs">
                      <div>
                        <span className="text-xs font-normal text-[#6B7280] dark:text-slate-400 block">Current defib fleet</span>
                        <span className="font-semibold text-[#111827] dark:text-slate-200 truncate block mt-0.5">
                          {fleet.units === null ? 'Quantity not reported' : fleet.units+' devices'} · {fleet.brand ?? 'Brand not reported'}
                        </span>
                      </div>

                      <div>
                        <span className="text-xs font-normal text-[#6B7280] dark:text-slate-400 block">Contract vendor</span>
                        <span className="font-semibold text-[#111827] dark:text-slate-200 truncate block mt-0.5">
                          {hasAgencyContractEvidence(agency) ? agency.competitorContract?.vendor || 'Not reported' : 'Not reported'}
                        </span>
                      </div>

                      <div>
                        <span className="text-xs font-normal text-[#6B7280] dark:text-slate-400 block">Documented planning model</span>
                        <span className="font-semibold text-[#047857] dark:text-emerald-400 tabular-nums block mt-0.5">
                          {formatCurrency(documentedPlanningEstimate(agency),{fallback:'Not reported'})}
                        </span>
                      </div>

                      <div>
                        <span className="text-xs font-normal text-[#6B7280] dark:text-slate-400 block">Key official</span>
                        <span className="font-semibold text-[#111827] dark:text-slate-200 truncate block mt-0.5">
                          {chiefContact ? `${chiefContact.title || 'Chief'}: ${chiefContact.name || 'Official'}` : 'Fire / EMS Chief'}
                        </span>
                      </div>
                    </div>

                    {/* Mobile Visual Intelligence Action Bar */}
                    <div className="flex flex-wrap items-center gap-1.5 mt-3 pt-3 border-t border-[#E5E4DF] dark:border-slate-800/80">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-0.5">
                        Intelligence:
                      </span>

                      <button
                        type="button"
                        onClick={() => setMobileClarityDrawer(prev => ({
                          ...prev,
                          [agency.id]: prev[agency.id] === 'deal_story' ? null : 'deal_story'
                        }))}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors border cursor-pointer ${
                          mobileClarityDrawer[agency.id] === 'deal_story'
                            ? 'bg-[#1E3A8A] text-white border-[#1E3A8A] shadow-xs'
                            : 'bg-white dark:bg-slate-800 text-[#1E3A8A] dark:text-blue-300 border-blue-200 dark:border-blue-900/60 hover:bg-blue-50 dark:hover:bg-slate-700'
                        }`}
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Deal Story</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setMobileClarityDrawer(prev => ({
                          ...prev,
                          [agency.id]: prev[agency.id] === 'battlecard' ? null : 'battlecard'
                        }))}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors border cursor-pointer ${
                          mobileClarityDrawer[agency.id] === 'battlecard'
                            ? 'bg-rose-700 text-white border-rose-700 shadow-xs'
                            : 'bg-white dark:bg-slate-800 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-slate-700'
                        }`}
                      >
                        <Scale className="w-3 h-3" />
                        <span>Battlecard</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setMobileClarityDrawer(prev => ({
                          ...prev,
                          [agency.id]: prev[agency.id] === 'score_explainer' ? null : 'score_explainer'
                        }))}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors border cursor-pointer ${
                          mobileClarityDrawer[agency.id] === 'score_explainer'
                            ? 'bg-indigo-700 text-white border-indigo-700 shadow-xs'
                            : 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-400 border-indigo-200 dark:border-indigo-900/60 hover:bg-indigo-50 dark:hover:bg-slate-700'
                        }`}
                      >
                        <Activity className="w-3 h-3" />
                        <span>PulseIQ Breakdown</span>
                      </button>
                    </div>

                    {/* Expandable Mobile Intelligence Drawer */}
                    {mobileClarityDrawer[agency.id] && (
                      <div className="mt-3">
                        {mobileClarityDrawer[agency.id] === 'deal_story' && (
                          <DealStoryBriefingView agency={agency} variant="compact" onOpenFullProfile={onSelectAgency} />
                        )}
                        {mobileClarityDrawer[agency.id] === 'battlecard' && (
                          <CompetitiveBattlecardView agency={agency} variant="compact" onOpenFullProfile={onSelectAgency} />
                        )}
                        {mobileClarityDrawer[agency.id] === 'score_explainer' && (
                          <PulseIqScoreExplainerHub agency={agency} agencies={agencies} weights={weights} variant="compact" onOpenFullProfile={onSelectAgency} />
                        )}
                      </div>
                    )}

                    {/* Field Quick Action Row (Ergonomic Thumb Targets >= 44px) */}
                    <div className="flex flex-wrap items-center gap-2 mt-3.5 pt-3 border-t border-[#E5E4DF] dark:border-slate-800">
                      
                      {/* 1-Tap Navigate Button */}
                      <a
                        href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(`${agency.name}, ${agency.address}, ${agency.city}, ${agency.stateCode}`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-10 px-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1E3A8A] dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-bold flex items-center gap-1.5 hover:bg-blue-100 transition-colors cursor-pointer"
                        title="Search this station on OpenStreetMap"
                      >
                        <Navigation className="w-4 h-4" />
                        <span>Navigate</span>
                      </a>

                      {/* 1-Tap Direct Call */}
                      {chiefContact?.phone ? (
                        <a
                          href={`tel:${chiefContact.phone}`}
                          className="h-10 px-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-100 transition-colors"
                          title={`Direct call to ${chiefContact.name}`}
                        >
                          <Phone className="w-4 h-4" />
                          <span>Call Chief</span>
                        </a>
                      ) : (
                        <button
                          disabled
                          className="h-10 px-3.5 rounded-xl bg-[#F8F7F4] dark:bg-slate-800 text-[#9CA3AF] border border-[#E5E4DF] dark:border-slate-700 text-xs font-medium flex items-center gap-1.5 opacity-60 cursor-not-allowed"
                        >
                          <Phone className="w-4 h-4" />
                          <span>No Phone</span>
                        </button>
                      )}

                      {/* Full Profile CTA */}
                      <button
                        onClick={() => onSelectAgency(agency)}
                        className="h-10 px-3.5 rounded-xl ml-auto bg-[#F8F7F4] dark:bg-slate-800 hover:bg-[#E5E4DF] dark:hover:bg-slate-700 text-[#111827] dark:text-slate-100 text-xs font-bold border border-[#E5E4DF] dark:border-slate-700 flex items-center gap-1 cursor-pointer transition-colors"
                        title="Open complete clinical, financial & TCO dossier"
                      >
                        <span>Open agency profile</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>

                    </div>
                  </div>

                </motion.div>
              );
            })
          )}
        </div>

        {/* Load More Pagination Button when accounts exceed visibleCardCount */}
        {filteredAgencies.length > visibleCardCount && (
          <div className="pt-2 pb-4 text-center">
            <button
              onClick={() => setVisibleCardCount(prev => prev + 24)}
              className="px-5 py-2.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-[#F1EFEA] dark:hover:bg-slate-700 border border-[#E5E4DF] dark:border-slate-700 text-xs font-bold text-[#111827] dark:text-slate-100 shadow-2xs transition-all cursor-pointer"
            >
              Show More Accounts ({filteredAgencies.length - visibleCardCount} remaining) &darr;
            </button>
          </div>
        )}

      </div>

    </div>
  );
};
