import { workspaceStore } from '../services/privateSession';
import { matchesAgencyScope, savedDirectoryLabel } from '../utils/providerRecordTrust';
import {ProviderAddressMapping} from './ProviderAddressMapping';
import {locationOverlay,useLocationRevision,loadProviderMapState,mapLocationEvidence,originalMapAgency} from '../services/providerLocation';
import {loadedLocationState,snapshotMapRows} from '../services/nationalLocationSnapshot';
import {PublicRegistryLocationMarkers} from './PublicRegistryLocationMarkers';
import {SecondaryPracticeLocationMarkers} from './SecondaryPracticeLocationMarkers';
import {NerisStationMapMarkers,NerisMapStationDetails} from './NerisStationMapMarkers';
import {loadNerisMapState,filterNerisMap,groupNerisMap,type NerisMapData} from '../services/nerisStationMap';
import {loadSecondaryDiscovery,filterSecondaryDiscovery,groupSecondaryDiscovery,type SecondaryDiscovery} from '../services/nppesSecondaryDiscovery';
import {registryIdentityKey} from '../services/registryAccountLink';
import {EquipmentMapFilter,useEquipmentMapFilter} from './EquipmentMapFilter';
import {equipmentGeographyScope,matchesEquipmentFilter,equipmentMapStyle,EQUIPMENT_MAP_STYLES} from '../utils/equipmentPresence';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Source: Google Maps Platform Code Assist
import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { 
  APIProvider, 
  Map, 
  AdvancedMarker, 
  InfoWindow,
  useMap,
  MapControl,
  ControlPosition
} from '@vis.gl/react-google-maps';
import { Agency, PriorityTier } from '../types';
import { AgencyCompareButton } from './AgencyCompareButton';
import { 
  MapPin, 
  Navigation, 
  Search, 
  Filter, 
  Layers, 
  Maximize2, 
  RotateCcw, 
  ExternalLink, 
  CheckCircle2, 
  AlertTriangle, 
  Flame, 
  Siren, 
  Car, 
  ShieldCheck, 
  Key, 
  Info, 
  X, 
  Compass,
  Building2,
  Phone,
  FileText,
  LocateFixed,
  Radio,
  SlidersHorizontal,
  ChevronRight,
  ArrowRight
} from 'lucide-react';
import { formatCurrency, formatScore, formatDistanceMiles, formatInteger } from '../utils/numberFormatting';
import { agencySearchScore } from '../utils/agencySearch';
import { ALL_50_STATES_SUMMARIES } from '../data/nationalGeographicData';
import { territoryEngine } from '../services/territoryIntelligenceEngine';
import {
  describePulseIqScoreSummary,
  PulseIqClusterSummary,
  PulseIqEstimateLabel,
  PulseIqMarkerEstimate,
  summarizePulseIqScores,
} from './PulseIqEstimateLabel';
import { TerritoryMapPulseIqScore } from './PulseIqSurfaceDisplays';
import { groupOverlappingMapMarkers } from '../utils/mapMarkerClusters';
import { isPulseIqScoreWithinRange } from '../utils/pulseIqRange';

interface GoogleMapsTerritoryExplorerProps {
  agencies: Agency[];
  onSelectAgency: (agency: Agency) => void;
  onToggleRoute?: (agencyId: string) => void;
  onOpenRfpGenerator?: (agency: Agency) => void;
  onOpenDataLineage?: (agency: Agency) => void;
  globalState?: string;
  globalCounty?: string;
  globalCity?: string;
  globalCategory?: 'all' | 'ems' | 'fire';
  activeAccount?: Agency | null;
  onSelectState?: (state: string) => void;
  onSelectCounty?: (county: string) => void;
  onSelectCity?: (city: string) => void;
  onSelectCategory?: (category: 'all' | 'ems' | 'fire') => void;
  onSwitchToTacticalGis?: () => void;
  comparedAgencyIds?: string[];
  onToggleAgencyComparison?: (agency: Agency) => void;
}

const GOOGLE_MAP_SESSION_KEY = 'ems-google-territory-filters-v1';
type GoogleMapFilterSession = {
  searchQuery?: string;
  selectedTier?: string;
  minPulseIqScore?: string;
  maxPulseIqScore?: string;
  mapTypeId?: string;
  nearMeRadiusMiles?: number;
  mapBuilt?: boolean;
};

function readGoogleMapFilterSession(): GoogleMapFilterSession {
  try {
    const saved = JSON.parse(workspaceStore(true).getItem(GOOGLE_MAP_SESSION_KEY) || '{}') as GoogleMapFilterSession;
    return {
      searchQuery: typeof saved.searchQuery === 'string' ? saved.searchQuery : '',
      selectedTier: typeof saved.selectedTier === 'string' ? saved.selectedTier : 'all',
      minPulseIqScore: typeof saved.minPulseIqScore === 'string' ? saved.minPulseIqScore : '',
      maxPulseIqScore: typeof saved.maxPulseIqScore === 'string' ? saved.maxPulseIqScore : '',
      mapTypeId: ['roadmap', 'satellite', 'hybrid', 'terrain'].includes(saved.mapTypeId || '')
        ? saved.mapTypeId
        : 'roadmap',
      nearMeRadiusMiles: Number.isFinite(saved.nearMeRadiusMiles)
        ? Math.max(5, Math.min(100, saved.nearMeRadiusMiles!))
        : 25,
      mapBuilt: saved.mapBuilt === true,
    };
  } catch {
    return {};
  }
}

const TIER_COLORS: Record<PriorityTier, { bg: string; border: string; glyph: string; badge: string }> = {
  'Critical Opportunity': {
    bg: '#DC2626',
    border: '#991B1B',
    glyph: '#FFFFFF',
    badge: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800'
  },
  'High Value': {
    bg: '#D97706',
    border: '#B45309',
    glyph: '#FFFFFF',
    badge: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
  },
  'Mid-Term Pipeline': {
    bg: '#2563EB',
    border: '#1E3A8A',
    glyph: '#FFFFFF',
    badge: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800'
  },
  'Maintained Account': {
    bg: '#475569',
    border: '#1E293B',
    glyph: '#FFFFFF',
    badge: 'bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
  }
};

// Accurate Haversine Distance Calculation (in Statute Miles)
function calculateDistanceMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3958.8; // Earth radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

interface RecenterControlProps {
  userLocation: { lat: number; lng: number } | null;
  isPermissionGranted: boolean;
  onRecenter?: () => void;
}

const RecenterControl: React.FC<RecenterControlProps> = ({ userLocation, isPermissionGranted, onRecenter }) => {
  const map = useMap();

  const handleRecenter = () => {
    if (userLocation && map) {
      map.panTo({ lat: userLocation.lat, lng: userLocation.lng });
      map.setZoom(11);
    }
    if (onRecenter) {
      onRecenter();
    }
  };

  if (!isPermissionGranted || !userLocation) return null;

  return (
    <MapControl position={ControlPosition.RIGHT_BOTTOM}>
      <div className="m-2.5 mb-6">
        <button
          type="button"
          onClick={handleRecenter}
          className="gmap-ctl"
          title="Recenter map to your current location"
          aria-label="Recenter map to your current location"
        >
          <LocateFixed className="w-4 h-4 text-[#285EE8]" aria-hidden="true" />
          <span className="gmap-ctl-label">Recenter to Location</span>
        </button>
      </div>
    </MapControl>
  );
};

interface CameraSyncProps {
  center: { lat: number; lng: number };
  zoom: number;
}

/** Moves the camera when the territory target changes, without locking user pan/zoom. */
const CameraSync: React.FC<CameraSyncProps> = ({ center, zoom }) => {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.moveCamera({ center, zoom });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, center.lat, center.lng, zoom]);
  return null;
};

interface FitAreaControlProps {
  points: { lat: number; lng: number }[];
  fallbackCenter: { lat: number; lng: number };
  fallbackZoom: number;
  automatic?: boolean;
}

/** Fits the camera to the real bounds of the agency coordinates currently plotted. */
const FitAreaControl: React.FC<FitAreaControlProps> = ({ points, fallbackCenter, fallbackZoom, automatic = true }) => {
  const map = useMap();
  const handleFit = () => {
    if (!map) return;
    if (points.length === 0) {
      map.moveCamera({ center: fallbackCenter, zoom: fallbackZoom });
      return;
    }
    if (points.length === 1) {
      map.moveCamera({ center: points[0], zoom: Math.max(fallbackZoom, 12) });
      return;
    }
    let south = 90, west = 180, north = -90, east = -180;
    for (const p of points) {
      south = Math.min(south, p.lat); north = Math.max(north, p.lat);
      west = Math.min(west, p.lng); east = Math.max(east, p.lng);
    }
    map.fitBounds({ south, west, north, east }, 48);
  };
  const locationKey=points.map(point=>`${point.lat},${point.lng}`).join(';');
  useEffect(()=>{
    // Fit a changed record set once. Hovering or manually panning must not reset the camera.
    if(automatic)handleFit();
    // The serialized coordinates deliberately replace the freshly allocated points array.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[map,locationKey,automatic]);
  return (
    <MapControl position={ControlPosition.RIGHT_TOP}>
      <div className="m-2.5">
        <button
          type="button"
          onClick={handleFit}
          data-testid="button-gmap-fit-area"
          className="gmap-ctl"
          title={points.length ? `Fit all ${points.length} plotted locations` : 'Return to territory view'}
          aria-label={points.length ? `Fit map to ${points.length} plotted locations` : 'Return map to territory view'}
        >
          <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Fit area</span>
        </button>
      </div>
    </MapControl>
  );
};

export const GoogleMapsTerritoryExplorer: React.FC<GoogleMapsTerritoryExplorerProps> = ({
  agencies: originalAgencies,
  onSelectAgency:selectSavedAgency,
  onToggleRoute,
  onOpenRfpGenerator,
  onOpenDataLineage,
  globalState = 'all',
  globalCounty = 'all',
  globalCity = 'all',
  globalCategory = 'all',
  activeAccount,
  onSelectState,
  onSelectCounty,
  onSelectCity,
  onSelectCategory,
  onSwitchToTacticalGis,
  comparedAgencyIds = [],
  onToggleAgencyComparison
}) => {
  const locationRevision=useLocationRevision();
  const onSelectAgency=useCallback((a:Agency)=>selectSavedAgency(originalMapAgency(a)),[selectSavedAgency]);
  const [showPublicRegistry,setShowPublicRegistry]=useState(true),[publicPage,setPublicPage]=useState(0);
  const [showNeris,setShowNeris]=useState(true),[nerisPage,setNerisPage]=useState(0),[nerisData,setNerisData]=useState<NerisMapData|null>(null),[nerisStatus,setNerisStatus]=useState<'idle'|'loading'|'ready'|'unavailable'>('idle'),[nerisRetry,setNerisRetry]=useState(0);
  const [showSecondary,setShowSecondary]=useState(false),[secondaryPage,setSecondaryPage]=useState(0),[secondaryData,setSecondaryData]=useState<SecondaryDiscovery|null>(null),[secondaryStatus,setSecondaryStatus]=useState<'idle'|'loading'|'ready'|'unavailable'>('idle'),[secondaryRetry,setSecondaryRetry]=useState(0);
  useEffect(()=>{if(globalState!=='all')void loadProviderMapState(globalState);setPublicPage(0);},[globalState,globalCounty,globalCity,globalCategory]);
  const publicState=loadedLocationState(globalState);
  const agencies=useMemo(()=>originalAgencies.map(a=>locationOverlay(a,originalAgencies)),[originalAgencies,locationRevision]);
  const mappedIds=useMemo(()=>new Set(agencies.filter((a,i)=>a!==originalAgencies[i]).map(a=>a.id)),[agencies,originalAgencies]);
  const [savedMapFilters] = useState(readGoogleMapFilterSession);
  const [searchQuery, setSearchQuery] = useState<string>(savedMapFilters.searchQuery ?? '');
  useEffect(()=>{setPublicPage(0);},[searchQuery]);
  const publicRows=useMemo(()=>{
   const existing=new Set(originalAgencies.flatMap(a=>mappedIds.has(a.id)&&a.registryIdentity?[registryIdentityKey(a.registryIdentity)]:[]).filter(Boolean));
   return snapshotMapRows(publicState,{county:globalCounty,city:globalCity,category:globalCategory,query:searchQuery}).filter(e=>!existing.has(e.key));
  },[publicState,globalCounty,globalCity,globalCategory,originalAgencies,mappedIds,searchQuery]);
  const publicPageSize=150-(showSecondary&&globalCategory!=='fire'&&globalState!=='all'?50:0)-(showNeris&&globalCategory!=='ems'&&globalState!=='all'?50:0);
  const publicCurrent=Math.min(publicPage,Math.max(0,Math.ceil(publicRows.length/publicPageSize)-1));
  const publicPins=useMemo(()=>showPublicRegistry?publicRows.slice(publicCurrent*publicPageSize,(publicCurrent+1)*publicPageSize):[],[showPublicRegistry,publicRows,publicCurrent,publicPageSize]);

  // Resolve Google Maps API Key from environment or localStorage
  const envKey = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_GOOGLE_MAPS_API_KEY || '';
  const [storedKey, setStoredKey] = useState<string>(() => {
    try {
      return localStorage.getItem('gmp_api_key') || '';
    } catch {
      return '';
    }
  });

  const activeApiKey = envKey || storedKey;
  const [keyInputDraft, setKeyInputDraft] = useState<string>('');
  const [showKeyModal, setShowKeyModal] = useState<boolean>(false);

  // Territory Selection Form State for Map Building (Anti-Crash Gateway)
  const [targetState, setTargetState] = useState<string>(globalState !== 'all' ? globalState : 'IL');
  const [targetCounty, setTargetCounty] = useState<string>(globalCounty !== 'all' ? globalCounty : 'all');

  // Geolocation / Near Me State
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [isPermissionGranted, setIsPermissionGranted] = useState<boolean>(false);
  const [isLocating, setIsLocating] = useState<boolean>(() => {
    // Start locating automatically unless an account or explicit county is already provided
    return !activeAccount && (globalState === 'all' || globalCounty === 'all');
  });
  const [locationError, setLocationError] = useState<string | null>(null);
  const [isNearMeActive, setIsNearMeActive] = useState<boolean>(false);
  const [nearMeRadiusMiles, setNearMeRadiusMiles] = useState<number>(savedMapFilters.nearMeRadiusMiles ?? 25);

  // Manual Map Building Trigger (Crash Prevention: Do NOT load national view by default)
  const [hasUserBuiltMap, setHasUserBuiltMap] = useState<boolean>(() => {
    // If a specific state & county is already selected or an account is active, allow building immediately
    return Boolean(activeAccount) || savedMapFilters.mapBuilt === true || (globalState !== 'all' && globalCounty !== 'all');
  });

  // Query browser geolocation permission status
  useEffect(() => {
    if (typeof navigator !== 'undefined' && 'permissions' in navigator && navigator.permissions?.query) {
      navigator.permissions.query({ name: 'geolocation' }).then((result) => {
        setIsPermissionGranted(result.state === 'granted');
        result.onchange = () => {
          setIsPermissionGranted(result.state === 'granted');
        };
      }).catch(() => {
        // Fallback for browsers that do not support permission query for geolocation
      });
    }
  }, []);

  // Filters & Map Display Settings
  const secondaryEnabled=showSecondary&&globalState!=='all'&&globalCategory!=='fire'&&!isNearMeActive;
  useEffect(()=>{
   if(!secondaryEnabled)return;
   let active=true;setSecondaryStatus('loading');
   loadSecondaryDiscovery().then(d=>{if(active){setSecondaryData(d);setSecondaryStatus('ready');}}).catch(()=>{if(active){setSecondaryData(null);setSecondaryStatus('unavailable');}});
   return()=>{active=false;};
  },[secondaryEnabled,secondaryRetry]);
  useEffect(()=>{setSecondaryPage(0);},[globalState,globalCounty,globalCity,globalCategory,searchQuery]);
  const secondaryRows=useMemo(()=>secondaryEnabled&&secondaryData?filterSecondaryDiscovery(secondaryData,{state:globalState,county:globalCounty,city:globalCity,category:globalCategory,query:searchQuery}):[],[secondaryEnabled,secondaryData,globalState,globalCounty,globalCity,globalCategory,searchQuery]);
  const secondaryGroups=useMemo(()=>groupSecondaryDiscovery(secondaryRows),[secondaryRows]);
  const secondaryCurrent=Math.min(secondaryPage,Math.max(0,Math.ceil(secondaryGroups.length/50)-1));
  const secondaryPins=useMemo(()=>secondaryGroups.slice(secondaryCurrent*50,(secondaryCurrent+1)*50),[secondaryGroups,secondaryCurrent]);
  const nerisEnabled=showNeris&&globalState!=='all'&&globalCategory!=='ems'&&!isNearMeActive;
  useEffect(()=>{
   if(!nerisEnabled)return;
   let active=true;setNerisData(null);setNerisStatus('loading');
   loadNerisMapState(globalState).then(d=>{if(active){setNerisData(d);setNerisStatus('ready');}}).catch(()=>{if(active){setNerisData(null);setNerisStatus('unavailable');}});
   return()=>{active=false;};
  },[nerisEnabled,globalState,nerisRetry]);
  useEffect(()=>{setNerisPage(0);},[globalState,globalCounty,globalCity,globalCategory,searchQuery]);
  const nerisRows=useMemo(()=>nerisEnabled&&nerisData?filterNerisMap(nerisData,{state:globalState,county:globalCounty,city:globalCity,category:globalCategory,query:searchQuery}):[],[nerisEnabled,nerisData,globalState,globalCounty,globalCity,globalCategory,searchQuery]);
  const nerisGroups=useMemo(()=>groupNerisMap(nerisRows),[nerisRows]);
  const nerisCurrent=Math.min(nerisPage,Math.max(0,Math.ceil(nerisGroups.length/50)-1));
  const nerisPins=useMemo(()=>nerisGroups.slice(nerisCurrent*50,(nerisCurrent+1)*50),[nerisGroups,nerisCurrent]);
  const [equipmentFilter,setEquipmentFilter]=useEquipmentMapFilter();
  const [colorByEquipment,setColorByEquipment]=useState(false);
  useEffect(()=>{if(equipmentFilter.presence!=='all'||equipmentFilter.evidence==='documented')setColorByEquipment(true);},[equipmentFilter]);
  const [selectedTier, setSelectedTier] = useState<string>(savedMapFilters.selectedTier ?? 'all');
  const [minPulseIqScore, setMinPulseIqScore] = useState<string>(savedMapFilters.minPulseIqScore ?? '');
  const [maxPulseIqScore, setMaxPulseIqScore] = useState<string>(savedMapFilters.maxPulseIqScore ?? '');
  const [selectedAgencyForInfo, setSelectedAgencyForInfo] = useState<Agency | null>(null);
  const [mapTypeId, setMapTypeId] = useState<string>(savedMapFilters.mapTypeId ?? 'roadmap');
  const [showNearbyDrawer, setShowNearbyDrawer] = useState<boolean>(true);

  useEffect(() => {
    try {
      workspaceStore(true).setItem(GOOGLE_MAP_SESSION_KEY, JSON.stringify({
        searchQuery,
        selectedTier,
        minPulseIqScore,
        maxPulseIqScore,
        mapTypeId,
        nearMeRadiusMiles,
        // Never restore a nearby search as a nationwide search; the user's
        // precise location intentionally remains in memory only.
        mapBuilt: hasUserBuiltMap && !isNearMeActive,
      } satisfies GoogleMapFilterSession));
    } catch {
      // Session storage is optional; map filters remain usable without it.
    }
  }, [searchQuery, selectedTier, minPulseIqScore, maxPulseIqScore, mapTypeId, nearMeRadiusMiles, hasUserBuiltMap, isNearMeActive]);

  // Available counties for currently targeted state
  const countiesInTargetState = useMemo(() => {
    if (!targetState || targetState === 'all') return [];
    return territoryEngine.getCountiesForState(targetState.toUpperCase()).map(c => c.countyName).sort();
  }, [targetState]);

  // Synchronize when parent props change
  useEffect(() => {
    if (globalState && globalState !== 'all' && globalState !== targetState) {
      setTargetState(globalState);
    }
    if (globalCounty && globalCounty !== 'all' && globalCounty !== targetCounty) {
      setTargetCounty(globalCounty);
    }
    if (activeAccount || (globalState !== 'all' && globalCounty !== 'all')) {
      setHasUserBuiltMap(true);
    }
  }, [globalState, globalCounty, activeAccount]);

  // Handle GPS Current Location Request
  const handleUseCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser or device. Please select your State & County below.');
      setIsLocating(false);
      return;
    }

    setIsLocating(true);
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude
        };
        setUserLocation(coords);
        setIsPermissionGranted(true);
        setIsLocating(false);
        setIsNearMeActive(true);
        setNearMeRadiusMiles(25);
        setHasUserBuiltMap(true); // Allow map to build safely focused on user's 25-mile radius
      },
      (error) => {
        setIsLocating(false);
        let msg = 'Unable to retrieve your location.';
        if (error.code === error.PERMISSION_DENIED) {
          setIsPermissionGranted(false);
          msg = 'Location permission was denied. Please select your State & County below to build the map.';
        } else if (error.code === error.TIMEOUT) {
          msg = 'Location request timed out. Please select your State & County below to build the map.';
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          msg = 'Location position unavailable. Please select your State & County below to build the map.';
        }
        setLocationError(msg);
      },
      {
        enableHighAccuracy: true,
        timeout: 9000,
        maximumAge: 60000
      }
    );
  }, []);

  // Recenter map to current user coordinates
  const handleRecenterToLocation = useCallback(() => {
    if (userLocation) {
      setIsNearMeActive(true);
      setNearMeRadiusMiles(25);
      setHasUserBuiltMap(true);
    } else {
      handleUseCurrentLocation();
    }
  }, [userLocation, handleUseCurrentLocation]);

  // Automatically request user geolocation on load
  useEffect(() => {
    if (activeAccount || (globalState !== 'all' && globalCounty !== 'all')) {
      setIsLocating(false);
      return;
    }
    handleUseCurrentLocation();
  }, [handleUseCurrentLocation, activeAccount, globalState, globalCounty]);

  // Filtered agencies based on State/County OR Near Me location
  const filteredAgencies = useMemo(() => {
    const minScore = minPulseIqScore === '' ? null : Number(minPulseIqScore);
    const maxScore = maxPulseIqScore === '' ? null : Number(maxPulseIqScore);
    let pool = agencies.filter((agency) => {
      if (!matchesEquipmentFilter(agency,equipmentFilter)) return false;
      // Geographic prospect centroids are not provider street locations.
      if(!mappedIds.has(agency.id))return false;
      return Number.isFinite(agency.latitude) && Math.abs(agency.latitude)<=90 &&
             Number.isFinite(agency.longitude) && Math.abs(agency.longitude)<=180 &&
             !(agency.latitude===0 && agency.longitude===0);
    });

    // 1. Discipline Filter (All / EMS / Fire)
    if (globalCategory === 'fire') {
      pool = pool.filter(a => matchesAgencyScope(a, 'fire'));
    } else if (globalCategory === 'ems') {
      pool = pool.filter(a => matchesAgencyScope(a, 'ems'));
    }

    // 2. Near Me Geolocation Mode
    if (isNearMeActive && userLocation) {
      pool = pool.map(agency => {
        const dist = calculateDistanceMiles(userLocation.lat, userLocation.lng, agency.latitude, agency.longitude);
        return { agency, dist };
      })
      .filter(item => item.dist <= nearMeRadiusMiles)
      .sort((a, b) => a.dist - b.dist)
      .map(item => item.agency);
    } else {
      // 3. State & County Mode (Anti-Crash Filter)
      if (globalState && globalState !== 'all') {
        pool = pool.filter(a => (a.stateCode || '').trim().toUpperCase() === globalState.trim().toUpperCase());
      }
      if (globalCounty && globalCounty !== 'all') {
        pool = pool.filter(a => (a.county || '').trim().toLowerCase().includes(globalCounty.trim().toLowerCase()));
      }
      if (globalCity && globalCity !== 'all') {
        pool = pool.filter(a => (a.city || '').trim().toLowerCase().includes(globalCity.trim().toLowerCase()));
      }
    }

    // 4. Priority Tier Filter
    if (selectedTier !== 'all') {
      pool = pool.filter(a => a.zollOpportunity?.priorityTier === selectedTier);
    }

    // 5. Search Query
    if (searchQuery.trim()) {
      const query = searchQuery.trim();
      pool = pool
        .map((agency) => ({ agency, score: agencySearchScore(agency, query) }))
        .filter((result) => result.score > 0)
        .sort((a, b) => b.score - a.score)
        .map(({ agency }) => agency);
    }

    // 6. PulseIQ range; missing or invalid estimates are excluded only while a bound is active.
    if (minScore !== null || maxScore !== null) {
      pool = pool.filter(a =>
        isPulseIqScoreWithinRange(a.zollOpportunity?.pulseIqScore, minScore, maxScore),
      );
    }

    // 7. Safe Marker Ceiling (Guards mobile memory & WebGL from crashing)
    // Limits simultaneously rendered map markers to top 150 prioritized records
    return pool.slice(0, 150);
  }, [
    agencies,
    globalCategory,
    isNearMeActive,
    userLocation,
    nearMeRadiusMiles,
    globalState,
    globalCounty,
    globalCity,
    selectedTier,
    equipmentFilter,
    searchQuery,
    minPulseIqScore,
    maxPulseIqScore,
    mappedIds,
  ]);

  // Compute map center and zoom
  const mapCenter = useMemo(() => {
    if (isNearMeActive && userLocation) {
      return { lat: userLocation.lat, lng: userLocation.lng };
    }
    if (activeAccount) {
      const mapped=agencies.find(a=>a.id===activeAccount.id);
      if(mapped&&Number.isFinite(mapped.latitude)&&Number.isFinite(mapped.longitude)&&mappedIds.has(mapped.id))return {lat:mapped.latitude,lng:mapped.longitude};
    }
    if (filteredAgencies.length === 0 && publicPins.length > 0 && !isNearMeActive) {
      return {lat:publicPins.reduce((sum,p)=>sum+(p.match?.latitude??0),0)/publicPins.length,lng:publicPins.reduce((sum,p)=>sum+(p.match?.longitude??0),0)/publicPins.length};
    }
    if (filteredAgencies.length > 0) {
      const avgLat = filteredAgencies.reduce((acc, a) => acc + a.latitude, 0) / filteredAgencies.length;
      const avgLng = filteredAgencies.reduce((acc, a) => acc + a.longitude, 0) / filteredAgencies.length;
      return { lat: avgLat, lng: avgLng };
    }
    const federalPoints=[...secondaryPins,...nerisPins];
    if(federalPoints.length&&!isNearMeActive)return {lat:federalPoints.reduce((n,p)=>n+p.lat,0)/federalPoints.length,lng:federalPoints.reduce((n,p)=>n+p.lng,0)/federalPoints.length};
    // Default territory centroid (e.g. Illinois or Midwest)
    return { lat: 40.0, lng: -89.0 };
  }, [isNearMeActive, userLocation, activeAccount, filteredAgencies,agencies,mappedIds,publicPins,secondaryPins,nerisPins]);

  const mapZoom = useMemo(() => {
    if (isNearMeActive) {
      return nearMeRadiusMiles <= 15 ? 12 : nearMeRadiusMiles <= 25 ? 11 : 10;
    }
    if (activeAccount) return 13;
    if (globalCity !== 'all') return 12;
    if (globalCounty !== 'all') return 10;
    if (globalState !== 'all') return 8;
    return 8;
  }, [isNearMeActive, nearMeRadiusMiles, activeAccount, globalCity, globalCounty, globalState]);

  const [markerZoom, setMarkerZoom] = useState<number | null>(null);
  const [expandedMarkerClusterId, setExpandedMarkerClusterId] = useState<string | null>(null);
  const markerGroups = useMemo(
    () => groupOverlappingMapMarkers(filteredAgencies, markerZoom ?? mapZoom),
    [filteredAgencies, markerZoom, mapZoom],
  );
  const markerClusterIds = useMemo(
    () =>
      new Set(
        markerGroups
          .filter((group) => group.length > 1)
          .map((group) => group.map((agency) => agency.id).sort().join('|')),
      ),
    [markerGroups],
  );

  useEffect(() => {
    if (expandedMarkerClusterId && !markerClusterIds.has(expandedMarkerClusterId)) {
      setExpandedMarkerClusterId(null);
    }
  }, [expandedMarkerClusterId, markerClusterIds]);

  // Build Map Handler for User Selection
  const handleBuildMap = () => {
    if (onSelectState) onSelectState(targetState);
    if (onSelectCounty) onSelectCounty(targetCounty);
    setIsNearMeActive(false);
    setHasUserBuiltMap(true);
  };

  const handleResetToLauncher = () => {
    setHasUserBuiltMap(false);
    setIsNearMeActive(false);
    setSelectedAgencyForInfo(null);
  };

  const handleSaveCustomKey = () => {
    if (keyInputDraft.trim()) {
      try {
        localStorage.setItem('gmp_api_key', keyInputDraft.trim());
        setStoredKey(keyInputDraft.trim());
        setShowKeyModal(false);
      } catch (e) {
        console.error('Failed to save Google Maps key:', e);
      }
    }
  };

  const addressScope=useMemo(()=>equipmentGeographyScope(originalAgencies,{state:globalState,county:globalCounty,city:globalCity,category:globalCategory}),[originalAgencies,globalState,globalCounty,globalCity,globalCategory]);
  const vendorScope=useMemo(()=>equipmentGeographyScope(agencies,isNearMeActive?{category:globalCategory}:{state:globalState,county:globalCounty,city:globalCity,category:globalCategory}),[agencies,globalState,globalCounty,globalCity,globalCategory,isNearMeActive]);

  return (
    <div className="workspace-view-container gmap-workspace min-w-0 w-full space-y-4" data-testid="workspace-google-map">
      <label className="block text-sm font-medium">Search map locations
        <input type="search" className="mt-1 block w-full rounded border bg-transparent p-2" data-testid="territory-map-search"
          value={searchQuery} onChange={event=>setSearchQuery(event.target.value)} placeholder="Agency, city, ZIP or registry ID" />
      </label>
      <section className="pi-surface p-3 min-w-0 space-y-2" aria-label="Bundled public registry locations">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showPublicRegistry} disabled={!publicState||isNearMeActive} onChange={e=>{setShowPublicRegistry(e.target.checked);setPublicPage(0);}}/> Show public registry street locations</label>
        <p className="text-xs">{globalState==='all'?'Select a state to load its public registry locations.':publicState?publicRows.length.toLocaleString()+' mapped, unlinked public source listings in this geography. Source snapshot '+publicState.generatedAt.slice(0,10)+'.':'No validated bundled location snapshot for this state yet.'} Separate teal markers, not saved accounts, equipment evidence or confirmed stations.</p>
        {showPublicRegistry&&!isNearMeActive&&publicRows.length>publicPageSize&&<div className="flex flex-wrap gap-2 items-center"><button className="workspace-button" type="button" disabled={publicCurrent===0} onClick={()=>setPublicPage(publicCurrent-1)}>Previous locations</button><span className="text-xs">Showing {publicCurrent*publicPageSize+1}–{Math.min((publicCurrent+1)*publicPageSize,publicRows.length)} of {publicRows.length}</span><button className="workspace-button" type="button" disabled={(publicCurrent+1)*publicPageSize>=publicRows.length} onClick={()=>setPublicPage(publicCurrent+1)}>Next locations</button></div>}
      </section>
      <section className="pi-surface p-3 min-w-0 space-y-2" aria-label="Federal secondary practice location map">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showSecondary} disabled={globalState==='all'||globalCategory==='fire'||isNearMeActive} onChange={e=>{setShowSecondary(e.target.checked);setPublicPage(0);setSecondaryPage(0);}}/> Show federal secondary practice addresses</label>
        <p className="text-xs">Purple S markers: November 2026 NPPES practice addresses with approximate Census coordinates. Separate from account markers, primary registry listings and station counts. Select a state in EMS or All mode. Search and address geography apply; opportunity and equipment filters do not apply. Disabled in Near Me mode.</p>
        {secondaryEnabled&&secondaryStatus==='loading'&&<p role="status" className="text-xs">Loading federal address evidence…</p>}
        {secondaryEnabled&&secondaryStatus==='unavailable'&&<p role="alert" className="text-xs">Federal geographic evidence unavailable. <button type="button" className="underline" onClick={()=>setSecondaryRetry(x=>x+1)}>Retry</button></p>}
        {secondaryEnabled&&secondaryStatus==='ready'&&<p role="status" className="text-xs" data-testid="secondary-location-map-count">{secondaryRows.length} source address records at {secondaryGroups.length} approximate points in this selection. {secondaryGroups.length?'Shared points are grouped without merging organizations.':'No matching approximate points in this source snapshot.'} End-user validation required.</p>}
        {secondaryEnabled&&secondaryGroups.length>50&&<div className="flex flex-wrap items-center gap-2"><button className="workspace-button" type="button" disabled={secondaryCurrent===0} onClick={()=>setSecondaryPage(secondaryCurrent-1)}>Previous points</button><span className="text-xs">Points {secondaryCurrent*50+1}–{Math.min((secondaryCurrent+1)*50,secondaryGroups.length)} of {secondaryGroups.length}</span><button className="workspace-button" type="button" disabled={(secondaryCurrent+1)*50>=secondaryGroups.length} onClick={()=>setSecondaryPage(secondaryCurrent+1)}>Next points</button></div>}
      </section>
      <section className="pi-surface p-3 min-w-0 space-y-2" aria-label="Federal NERIS station locations">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showNeris} disabled={globalState==='all'||globalCategory==='ems'||isNearMeActive} onChange={e=>{setShowNeris(e.target.checked);setPublicPage(0);setNerisPage(0);}}/> Show federal fire station locations</label>
        <p className="text-xs">Amber F markers: NERIS-reported station points. State follows the reported station address; county is derived from bundled generalized county boundaries, not a service territory. Select a state in Fire or All mode. Search and geography apply; account opportunity and equipment filters do not apply. Not available in Near Me mode.</p>
        {nerisEnabled&&nerisStatus==='loading'&&<p role="status">Loading federal station records…</p>}
        {nerisEnabled&&nerisStatus==='unavailable'&&<p role="alert">Station map evidence unavailable. <button type="button" className="underline" onClick={()=>setNerisRetry(n=>n+1)}>Retry</button></p>}
        {nerisEnabled&&nerisStatus==='ready'&&nerisData?.state===globalState&&<><p role="status" className="text-xs" data-testid="neris-station-map-count">{nerisRows.length.toLocaleString()} station source records · {nerisGroups.length.toLocaleString()} distinct coordinate points in this selection. {nerisRows.filter(s=>!s.countyFips).length} without assigned point county. End-user validation required.</p>
        {nerisGroups.length>50&&<div className="flex flex-wrap gap-2 items-center"><button className="workspace-button" type="button" disabled={!nerisCurrent} onClick={()=>setNerisPage(nerisCurrent-1)}>Previous stations</button><span className="text-xs">Points {nerisCurrent*50+1}–{Math.min((nerisCurrent+1)*50,nerisGroups.length)} of {nerisGroups.length}</span><button className="workspace-button" type="button" disabled={(nerisCurrent+1)*50>=nerisGroups.length} onClick={()=>setNerisPage(nerisCurrent+1)}>Next stations</button></div>}
        {!!nerisRows.length&&<details className="text-sm"><summary className="cursor-pointer font-medium">Browse visible station records</summary><ul className="divide-y max-h-96 overflow-y-auto">{nerisPins.flatMap(g=>g.rows).map(s=><li key={s.id}><NerisMapStationDetails station={s} countyNames={nerisData.countyNames} agencies={originalAgencies} onOpen={onSelectAgency}/></li>)}{nerisRows.filter(s=>!s.coordinates).map(s=><li key={s.id}><NerisMapStationDetails station={s} countyNames={nerisData.countyNames} agencies={originalAgencies} onOpen={onSelectAgency}/></li>)}</ul></details>}
        </>}
      </section>
      <ProviderAddressMapping agencies={originalAgencies} scope={addressScope} state={globalState}/>
      <p className="text-xs" data-testid="saved-headquarters-count">{filteredAgencies.filter(a=>mapLocationEvidence(a)?.headquarters).length.toLocaleString()} saved NERIS headquarters in this selection. Reported points can be shared and do not establish a building or station.</p>
      <EquipmentMapFilter value={equipmentFilter} onChange={setEquipmentFilter} agencies={vendorScope} scopeLabel="selected geography and provider scope, before search, score and equipment filtering; Near Me counts are before distance filtering" onOpen={onSelectAgency}/>
      <section className="equipment-map-legend" aria-label="Map marker colors"><label>Color agency markers by <select value={colorByEquipment?'equipment':'priority'} onChange={e=>setColorByEquipment(e.target.value==='equipment')}><option value="priority">Opportunity priority</option><option value="equipment">{equipmentFilter.evidence==='documented'?'Dated source observations':'Recorded vendor presence'}</option></select></label>{colorByEquipment&&<><div>{Object.values(EQUIPMENT_MAP_STYLES).map(style=><span key={style.glyph}><b style={{background:style.background,color:style.glyphColor}}>{style.glyph}</b>{style.label}</span>)}</div></>}</section>
      
      {/* ====================================================================
          TOP TOOLBAR / NAVIGATION STRIP
         ==================================================================== */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${isNearMeActive ? 'bg-emerald-500 animate-ping' : 'bg-[#285EE8] animate-pulse'}`} />
              <span className="text-xs font-bold uppercase tracking-wider text-[#285EE8] dark:text-blue-400">
                {isNearMeActive ? 'Live GPS Location Active' : 'Targeted Territory Explorer'}
              </span>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Google Maps Platform
              </span>
            </div>
            
            <h1 className="text-lg sm:text-2xl font-bold font-display text-slate-900 dark:text-white tracking-tight mt-1">
              {isNearMeActive 
                ? `Providers Near Your Location (${nearMeRadiusMiles} mi radius)` 
                : hasUserBuiltMap && globalCounty !== 'all'
                  ? `${globalCounty} County, ${globalState} Live Map`
                  : 'Google Maps Live Territory Explorer'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
              Street map and provider location records; address-range points are approximate.
            </p>
          </div>

          {/* Quick Actions (Location, Change Territory, Tactical GIS) */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* GPS "Near Me" Button */}
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={isLocating}
              className={`h-9 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs ${
                isNearMeActive
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500 ring-2 ring-emerald-400/30'
                  : 'bg-[#285EE8] text-white hover:bg-[#194BC8]'
              }`}
              title="Use current GPS location to find nearest EMS and Fire stations"
            >
              <LocateFixed className={`w-4 h-4 ${isLocating ? 'animate-spin' : ''}`} />
              <span>{isLocating ? 'Locating GPS...' : isNearMeActive ? 'GPS Active (Near Me)' : 'Use My Location'}</span>
            </button>

            {/* Recenter to Location Control (Visible if permission granted and location known) */}
            {isPermissionGranted && userLocation && (
              <button
                type="button"
                onClick={handleRecenterToLocation}
                className="h-9 px-3 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                title="Recenter map directly to your detected location"
              >
                <LocateFixed className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Recenter to Location</span>
              </button>
            )}

            {/* Change Territory Button */}
            {hasUserBuiltMap && (
              <button
                type="button"
                onClick={handleResetToLauncher}
                className="h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Change active county or select different state"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
                <span>Change Territory</span>
              </button>
            )}

            {/* Tactical GIS Switcher */}
            {onSwitchToTacticalGis && (
              <button
                type="button"
                onClick={onSwitchToTacticalGis}
                className="h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Switch to Tactical Hex GIS Heatmap"
              >
                <Layers className="w-3.5 h-3.5 text-blue-600" />
                <span className="hidden sm:inline">Tactical GIS</span>
              </button>
            )}

            {/* API Key Modal */}
            <button
              type="button"
              onClick={() => setShowKeyModal(true)}
              className="h-9 px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              title="Configure Google Maps API Key"
            >
              <Key className="w-3.5 h-3.5 text-amber-500" />
            </button>
          </div>
        </div>

        {/* Location Error Notice */}
        {locationError && (
          <div className="mt-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{locationError}</span>
            </span>
            <button
              type="button"
              onClick={() => setLocationError(null)}
              className="text-amber-700 hover:text-amber-900 dark:hover:text-white"
            >
              ✕
            </button>
          </div>
        )}
      </div>

      {/* ====================================================================
          GATEWAY STATE: PREVENT NATIONAL CRASH
          Auto-request geolocation on load to zoom to 25-mile radius.
          If locating or user has not selected a state/county, prevent national
          map from mounting to ensure 60 FPS mobile speed and stability!
         ==================================================================== */}
      {isLocating && !hasUserBuiltMap && !isNearMeActive ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 sm:p-12 shadow-md text-center max-w-xl mx-auto space-y-5 animate-in fade-in duration-200">
          <div className="w-16 h-16 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-[#285EE8] dark:text-blue-400 mx-auto flex items-center justify-center shadow-xs">
            <Radio className="w-8 h-8 animate-pulse text-[#285EE8]" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-bold font-display text-slate-900 dark:text-white">
              Locating Providers Near You
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto leading-relaxed">
              Requesting GPS position to zoom directly to EMS agencies and Fire stations within a 25-mile radius...
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping" />
            <span>Awaiting device location response</span>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                setIsLocating(false);
                setHasUserBuiltMap(false);
              }}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 cursor-pointer transition-colors"
            >
              Or Choose State &amp; County Manually &rarr;
            </button>
          </div>
        </div>
      ) : !hasUserBuiltMap && !isNearMeActive ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-10 shadow-md text-center max-w-3xl mx-auto space-y-6 animate-in fade-in duration-200">
          
          <div className="w-16 h-16 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-[#285EE8] dark:text-blue-400 mx-auto flex items-center justify-center shadow-xs">
            <Compass className="w-8 h-8" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-bold font-display text-slate-900 dark:text-white">
              Launch Live Google Maps Explorer
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-lg mx-auto leading-relaxed">
              Google Maps zooms directly to your local 25-mile radius or targeted county. National rendering of thousands of markers is disabled to guarantee 60 FPS mobile speed and prevent WebGL memory crashes.
            </p>
          </div>

          {/* Option A: Fast 1-Tap "Near Me" GPS Geolocation */}
          <div className="p-5 rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/30 border border-blue-200 dark:border-blue-800/60 text-left space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                  <LocateFixed className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white block">
                    Use My Current Location
                  </span>
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    Find and plot EMS agencies and Fire departments near you in real time
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleUseCurrentLocation}
                disabled={isLocating}
                className="h-11 px-5 rounded-xl bg-[#285EE8] hover:bg-[#194BC8] text-white text-xs font-bold transition-all shadow-md cursor-pointer shrink-0 flex items-center gap-2"
              >
                <span>{isLocating ? 'Locating...' : 'Locate Near Me'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-semibold uppercase tracking-wider text-slate-400 my-4">
            <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
            <span>Or Select State &amp; County</span>
            <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
          </div>

          {/* Option B: State & County Selection Form */}
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 text-left space-y-4">
            
            {/* Quick State Chips */}
            <div>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block mb-2">
                Popular Territories
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { code: 'IL', name: 'Illinois' },
                  { code: 'TX', name: 'Texas' },
                  { code: 'FL', name: 'Florida' },
                  { code: 'CA', name: 'California' },
                  { code: 'OH', name: 'Ohio' },
                  { code: 'PA', name: 'Pennsylvania' }
                ].map((st) => (
                  <button
                    key={st.code}
                    type="button"
                    onClick={() => {
                      setTargetState(st.code);
                      setTargetCounty('all');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      targetState === st.code
                        ? 'bg-[#285EE8] text-white shadow-xs'
                        : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 hover:border-[#285EE8]'
                    }`}
                  >
                    {st.name} ({st.code})
                  </button>
                ))}
              </div>
            </div>

            {/* State & County Dropdowns */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Target State
                </label>
                <select
                  value={targetState}
                  onChange={(e) => {
                    setTargetState(e.target.value);
                    setTargetCounty('all');
                  }}
                  className="w-full h-11 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white px-3 focus:outline-none focus:ring-2 focus:ring-[#285EE8]"
                >
                  {Object.entries(ALL_50_STATES_SUMMARIES)
                    .sort((a, b) => a[1].state.localeCompare(b[1].state))
                    .map(([code, s]) => (
                      <option key={code} value={code}>
                        {s.state} ({code})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Target County
                </label>
                <select
                  value={targetCounty}
                  onChange={(e) => setTargetCounty(e.target.value)}
                  className="w-full h-11 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white px-3 focus:outline-none focus:ring-2 focus:ring-[#285EE8]"
                >
                  <option value="all">All Counties in {targetState}</option>
                  {countiesInTargetState.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={handleBuildMap}
              className="w-full h-12 rounded-xl bg-slate-900 dark:bg-[#285EE8] hover:bg-slate-800 dark:hover:bg-[#194BC8] text-white text-sm font-bold flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer mt-2"
            >
              <span>Build Live Google Map for {targetCounty !== 'all' ? `${targetCounty} County, ` : ''}{targetState}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

        </div>
      ) : (
        /* ====================================================================
            LIVE MAP WORKSPACE (State/County or Near Me Active)
           ==================================================================== */
        <div className="space-y-4">
          
          {/* Map Controls Toolbar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs shadow-xs">
            
            <div className="flex flex-wrap items-center gap-2">
              {/* Discipline Switcher */}
              {onSelectCategory && (
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-100 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => onSelectCategory('all')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                      globalCategory === 'all'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    All Providers
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectCategory('ems')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                      globalCategory === 'ems'
                        ? 'bg-[#285EE8] text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    <Siren className="w-3.5 h-3.5" />
                    <span>EMS</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectCategory('fire')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                      globalCategory === 'fire'
                        ? 'bg-amber-600 text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span>Fire</span>
                  </button>
                </div>
              )}

              {/* Radius Filter for Near Me Mode */}
              {isNearMeActive && (
                <div className="flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2 py-1 rounded-lg">
                  <span className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">Radius:</span>
                  {[15, 25, 50].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setNearMeRadiusMiles(r)}
                      className={`px-2 py-0.5 rounded text-[11px] font-bold transition-colors cursor-pointer ${
                        nearMeRadiusMiles === r
                          ? 'bg-emerald-600 text-white'
                          : 'text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900'
                      }`}
                    >
                      {r} mi
                    </button>
                  ))}
                </div>
              )}

              {/* PulseIQ Estimate Range */}
              <div
                className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 dark:border-slate-700 dark:bg-slate-800"
                aria-label="PulseIQ estimate range filter"
              >
                <span className="mr-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  PulseIQ
                </span>
                <label className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Min
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    inputMode="numeric"
                    value={minPulseIqScore}
                    onChange={(event) => setMinPulseIqScore(event.target.value)}
                    placeholder="Any"
                    aria-label="Minimum PulseIQ estimate"
                    data-testid="pulseiq-range-min"
                    className="h-7 w-14 rounded-md border border-slate-300 bg-white px-1.5 text-xs font-semibold tabular-nums text-slate-900 outline-none focus:ring-2 focus:ring-[#285EE8] dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                  />
                </label>
                <label className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Max
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    inputMode="numeric"
                    value={maxPulseIqScore}
                    onChange={(event) => setMaxPulseIqScore(event.target.value)}
                    placeholder="Any"
                    aria-label="Maximum PulseIQ estimate"
                    data-testid="pulseiq-range-max"
                    className="h-7 w-14 rounded-md border border-slate-300 bg-white px-1.5 text-xs font-semibold tabular-nums text-slate-900 outline-none focus:ring-2 focus:ring-[#285EE8] dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                  />
                </label>
                {(minPulseIqScore !== '' || maxPulseIqScore !== '') && (
                  <>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      Unscored excluded
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setMinPulseIqScore('');
                        setMaxPulseIqScore('');
                      }}
                      className="rounded px-1.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 dark:text-blue-300 dark:hover:bg-slate-700"
                      aria-label="Clear PulseIQ estimate range"
                      data-testid="pulseiq-range-clear"
                    >
                      Clear
                    </button>
                  </>
                )}
              </div>

              {/* Map Type Switcher */}
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setMapTypeId('roadmap')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                    mapTypeId === 'roadmap' ? 'bg-white dark:bg-slate-900 font-bold text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  Roadmap
                </button>
                <button
                  type="button"
                  onClick={() => setMapTypeId('satellite')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                    mapTypeId === 'satellite' ? 'bg-white dark:bg-slate-900 font-bold text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  Satellite
                </button>
                <button
                  type="button"
                  onClick={() => setMapTypeId('terrain')}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                    mapTypeId === 'terrain' ? 'bg-white dark:bg-slate-900 font-bold text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  Terrain
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Plotting <strong className="text-slate-900 dark:text-white font-semibold">{filteredAgencies.length}</strong> mapped account records
              </span>
              <button
                type="button"
                onClick={() => setShowNearbyDrawer(prev => !prev)}
                className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100"
              >
                {showNearbyDrawer ? 'Hide Station List' : 'Show Station List'}
              </button>
            </div>
          </div>

          {/* Interactive Google Map Canvas */}
          <div className="gmap-frame relative w-full h-[min(440px,calc(var(--app-visible-height,100dvh)-9rem))] min-h-[17rem] sm:h-[560px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
            {activeApiKey ? (
              <APIProvider apiKey={activeApiKey} libraries={['marker', 'routes']}>
                <Map
                  mapId="DEMO_MAP_ID"
                  defaultCenter={mapCenter}
                  defaultZoom={mapZoom}
                  onZoomChanged={(event) => {
                    setMarkerZoom(event.detail.zoom);
                    setExpandedMarkerClusterId(null);
                  }}
                  gestureHandling="cooperative"
                  disableDefaultUI={false}
                  mapTypeId={mapTypeId}
                  className="w-full h-full"
                  style={{ width: '100%', height: '100%' }}
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                >
                  {/* User GPS Pin (Near Me Mode) */}
                  {isNearMeActive && userLocation && (
                    <AdvancedMarker
                      position={{ lat: userLocation.lat, lng: userLocation.lng }}
                      title="Your Current Location"
                      zIndex={1000}
                    >
                      <div className="relative flex items-center justify-center">
                        <span className="absolute w-8 h-8 rounded-full bg-blue-500/30 animate-ping" />
                        <span className="w-5 h-5 rounded-full bg-blue-600 border-2 border-white shadow-lg flex items-center justify-center text-white">
                          <LocateFixed className="w-3 h-3" />
                        </span>
                      </div>
                    </AdvancedMarker>
                  )}

                  <CameraSync center={mapCenter} zoom={mapZoom} />
                  <FitAreaControl
                    automatic={!activeAccount}
                    points={[...filteredAgencies.map(a=>({lat:a.latitude,lng:a.longitude})),...(!isNearMeActive?publicPins.flatMap(r=>r.match?[{lat:r.match.latitude,lng:r.match.longitude}]:[]):[]),...secondaryPins.map(g=>({lat:g.lat,lng:g.lng})),...nerisPins.map(g=>({lat:g.lat,lng:g.lng}))]}
                    fallbackCenter={mapCenter}
                    fallbackZoom={mapZoom}
                  />

                  {/* Native On-Map Recenter to Location Control */}
                  <RecenterControl
                    userLocation={userLocation}
                    isPermissionGranted={isPermissionGranted}
                    onRecenter={handleRecenterToLocation}
                  />

                  {/* Plotted Local Station Markers */}
                  {markerGroups.map((group) => {
                    if (group.length > 1) {
                      const clusterId = group.map((agency) => agency.id).sort().join('|');
                      const isExpanded = expandedMarkerClusterId === clusterId;
                      const pulseIqScores = group.map((agency) => agency.zollOpportunity?.pulseIqScore);
                      const pulseIqSummary = summarizePulseIqScores(pulseIqScores);
                      const position = {
                        lat: group.reduce((total, agency) => total + agency.latitude, 0) / group.length,
                        lng: group.reduce((total, agency) => total + agency.longitude, 0) / group.length,
                      };

                      return (
                        <React.Fragment key={`cluster-${clusterId}`}>
                          <AdvancedMarker
                            position={position}
                            title={`${group.length} agencies overlap; ${describePulseIqScoreSummary(pulseIqSummary)}. Select to inspect each agency.`}
                            onClick={() => {
                              setSelectedAgencyForInfo(null);
                              setExpandedMarkerClusterId(clusterId);
                            }}
                            zIndex={1100}
                          >
                            <div
                              aria-label={`${group.length} overlapping agencies; ${describePulseIqScoreSummary(pulseIqSummary)}`}
                              className="territory-agency-map-cluster"
                            >
                              <span className="text-sm font-bold leading-none tabular-nums">{group.length}</span>
                              <PulseIqClusterSummary scores={pulseIqScores} />
                            </div>
                          </AdvancedMarker>
                          {isExpanded && (
                            <InfoWindow
                              position={position}
                              onCloseClick={() => setExpandedMarkerClusterId(null)}
                            >
                              <div className="max-h-72 min-w-64 max-w-sm overflow-y-auto p-1 font-sans text-slate-900">
                                <h4 className="mb-2 border-b border-slate-200 pb-2 text-xs font-bold">
                                  {group.length} nearby agencies
                                </h4>
                                <div className="space-y-1">
                                  {group.map((agency) => (
                                    <button
                                      key={agency.id}
                                      type="button"
                                      onClick={() => {
                                        setExpandedMarkerClusterId(null);
                                        setSelectedAgencyForInfo(agency);
                                        onSelectAgency(agency);
                                      }}
                                      className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-2 text-left hover:border-blue-400 hover:bg-blue-50"
                                    >
                                      <span className="min-w-0">
                                        <span className="block truncate text-xs font-semibold">{agency.name}</span>
                                        <span className="block truncate text-[10px] text-slate-500">
                                          {agency.city}, {agency.stateCode}
                                        </span>
                                      </span>
                                      <PulseIqMarkerEstimate
                                        agencyId={agency.id}
                                        score={agency.zollOpportunity?.pulseIqScore}
                                        compact
                                      />
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </InfoWindow>
                          )}
                        </React.Fragment>
                      );
                    }

                    const agency = group[0];
                    const tier = agency.zollOpportunity?.priorityTier || 'Maintained Account';
                    const tierStyle = TIER_COLORS[tier] || TIER_COLORS['Maintained Account'];
                    const vendorStyle=equipmentMapStyle(agency,equipmentFilter.family,equipmentFilter.evidence);
                    const isSelected = selectedAgencyForInfo?.id === agency.id;
                    const pulseIqScore = agency.zollOpportunity?.pulseIqScore;
                    const pulseIqScoreLabel =
                      typeof pulseIqScore === 'number' && Number.isFinite(pulseIqScore)
                        ? formatScore(pulseIqScore)
                        : 'Not reported';

                    return (
                      <AdvancedMarker
                        key={agency.id}
                        position={{ lat: agency.latitude, lng: agency.longitude }}
                        title={`${agency.name} · ${mapLocationEvidence(agency)?.label} · ${colorByEquipment?vendorStyle.label:'PulseIQ estimate: '+pulseIqScoreLabel}`}
                        onClick={() => {
                          setSelectedAgencyForInfo(agency);
                          onSelectAgency(agency);
                        }}
                        zIndex={isSelected ? 999 : tier === 'Critical Opportunity' ? 500 : 100}
                      >
                        <div className={`territory-agency-map-marker${isSelected?' is-selected':''}${colorByEquipment?' is-equipment-layer':''}`}>
                          <PulseIqMarkerEstimate agencyId={agency.id} score={pulseIqScore} />
                          <span
                            className="territory-agency-map-dot"
                            style={{
                              backgroundColor: colorByEquipment ? vendorStyle.background : tierStyle.bg,
                              borderColor: colorByEquipment ? '#ffffff' : tierStyle.border,
                              color: colorByEquipment ? vendorStyle.glyphColor : tierStyle.glyph,
                            }}
                            aria-hidden="true"
                          >
                            {colorByEquipment ? vendorStyle.glyph : ''}
                          </span>
                        </div>
                      </AdvancedMarker>
                    );
                  })}

                  {/* Station InfoWindow Popup */}
                  {selectedAgencyForInfo && (() => {
                    const placement=mapLocationEvidence(selectedAgencyForInfo);
                    const infoTier = selectedAgencyForInfo.zollOpportunity?.priorityTier || 'Maintained Account';
                    const infoScore = selectedAgencyForInfo.zollOpportunity?.pulseIqScore;
                    const infoDefibBrand = selectedAgencyForInfo.installedFleet?.defibBrand || 'Frontline Defibrillators';
                    const infoDefibAge = selectedAgencyForInfo.installedFleet?.defibAgeYears ?? 0;
                    const infoMedicare = selectedAgencyForInfo.cmsData?.medicareAllowedAnnual ?? 0;
                    const distFromUser = userLocation 
                      ? calculateDistanceMiles(userLocation.lat, userLocation.lng, selectedAgencyForInfo.latitude, selectedAgencyForInfo.longitude)
                      : null;

                    return (
                      <InfoWindow
                        position={{ 
                          lat: selectedAgencyForInfo.latitude, 
                          lng: selectedAgencyForInfo.longitude 
                        }}
                        onCloseClick={() => setSelectedAgencyForInfo(null)}
                      >
                        <div className="p-1 max-w-xs sm:max-w-sm text-slate-900 font-sans">
                          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2 mb-2">
                            <div>
                              <span className="text-[11px] font-semibold text-blue-700">
                                {selectedAgencyForInfo.stateCode} · {selectedAgencyForInfo.registryIdentity?.identifier||selectedAgencyForInfo.fdid}
                                {distFromUser !== null && ` · ${distFromUser} mi away`}
                              </span>
                              <h4 className="font-bold text-sm text-slate-900 leading-tight">
                                {selectedAgencyForInfo.name}
                              </h4>
                              {placement&&<a href={placement.sourceUrl} target="_blank" rel="noreferrer" className="text-xs underline">{placement.label}</a>}
                            </div>
                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                              TIER_COLORS[infoTier]?.badge || 'bg-slate-100 text-slate-800'
                            }`}>
                              {infoTier}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-xs mb-2.5 bg-slate-50 p-2 rounded-lg border border-slate-100">
                            <TerritoryMapPulseIqScore score={infoScore} />
                            <div>
                              <span className="text-[11px] text-slate-500 font-medium block">Primary fleet</span>
                              <span className="font-semibold text-slate-800 text-xs">
                                {infoDefibBrand} (<span className="pi-data-number font-semibold">{infoDefibAge}</span> yrs)
                              </span>
                            </div>
                            <div>
                              <span className="text-[11px] text-slate-500 font-medium block">Medicare volume</span>
                              <span className="font-semibold text-emerald-700 text-xs pi-data-number">
                                {formatCurrency(infoMedicare, { perYear: true })}
                              </span>
                            </div>
                            <div>
                              <span className="text-[11px] text-slate-500 font-medium block">Jurisdiction</span>
                              <span className="text-slate-700 text-xs font-medium truncate block">
                                {selectedAgencyForInfo.county}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 pt-1">
                            {onToggleAgencyComparison && (
                              <AgencyCompareButton
                                agency={originalMapAgency(selectedAgencyForInfo)}
                                selected={comparedAgencyIds.includes(selectedAgencyForInfo.id)}
                                limitReached={comparedAgencyIds.length >= 3}
                                onToggle={onToggleAgencyComparison}
                                className="min-h-8"
                              />
                            )}
                            <button
                              type="button"
                              onClick={() => onSelectAgency(selectedAgencyForInfo)}
                              className="flex-1 py-1.5 px-3 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Open agency profile</span>
                            </button>

                            {placement&&!placement.headquarters&&selectedAgencyForInfo.googleMapsUri&&<a
                              href={selectedAgencyForInfo.googleMapsUri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="py-1.5 px-2.5 border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-medium transition-colors flex items-center gap-1"
                              title="Turn-by-turn driving directions in Google Maps"
                            >
                              <Navigation className="w-3 h-3 text-blue-600" />
                              <span>Directions</span>
                            </a>}
                          </div>
                        </div>
                      </InfoWindow>
                    );
                  })()}
                  {!isNearMeActive&&<PublicRegistryLocationMarkers rows={publicPins}/>}
                  {secondaryEnabled&&secondaryData&&<SecondaryPracticeLocationMarkers key={globalState+':'+globalCounty+':'+globalCity+':'+secondaryCurrent} groups={secondaryPins} countyNames={secondaryData.countyNames}/>}
                  {nerisEnabled&&nerisData?.state===globalState&&<NerisStationMapMarkers key={globalState+':'+globalCounty+':'+globalCity+':'+nerisCurrent} groups={nerisPins} countyNames={nerisData.countyNames} agencies={originalAgencies} onOpen={onSelectAgency}/>}
                </Map>
              </APIProvider>
            ) : (
              /* API Key Required Fallback */
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-slate-900 text-white space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400">
                  <MapPin className="w-7 h-7" />
                </div>
                <h3 className="text-lg font-bold text-white">Enable Google Maps Platform</h3>
                <p className="text-xs text-slate-400 max-w-sm">Enter your Google Maps API key to activate live vector markers and satellite rendering.</p>
                <div className="flex gap-2 max-w-sm w-full">
                  <input
                    type="password"
                    value={keyInputDraft}
                    onChange={(e) => setKeyInputDraft(e.target.value)}
                    placeholder="AIzaSy..."
                    className="flex-1 px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs font-mono text-white"
                  />
                  <button
                    onClick={handleSaveCustomKey}
                    className="px-4 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg"
                  >
                    Save Key
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Nearby Stations List Sheet (Mobile Friendly) */}
          {showNearbyDrawer && filteredAgencies.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-blue-600" />
                  <span>Mapped accounts in scope ({filteredAgencies.length})</span>
                </span>
                <span className="text-xs text-slate-500">Tap to inspect &amp; open</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
                {filteredAgencies.map((agency) => {
                  const isFire = matchesAgencyScope(agency, 'fire');
                  const dist = userLocation 
                    ? calculateDistanceMiles(userLocation.lat, userLocation.lng, agency.latitude, agency.longitude)
                    : null;

                  return (
                    <div
                      key={agency.id}
                      onClick={() => {
                        setSelectedAgencyForInfo(agency);
                        onSelectAgency(agency);
                      }}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 hover:border-[#285EE8] transition-colors cursor-pointer flex flex-col justify-between gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.2 rounded mb-1 ${
                            isFire ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' : 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                          }`}>
                            {isFire ? <Flame className="w-2.5 h-2.5" /> : <Siren className="w-2.5 h-2.5" />}
                            <span>{savedDirectoryLabel(agency)}</span>
                          </span>
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {agency.name}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {agency.city}, {agency.stateCode} {agency.county ? `· ${agency.county}` : ''}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <PulseIqEstimateLabel className="block text-[9px] text-slate-500 dark:text-slate-400" />
                          <span className="text-xs font-bold text-blue-700 dark:text-blue-400 pi-data-number">
                            {formatScore(agency.zollOpportunity?.pulseIqScore)}
                          </span>
                          {dist !== null && (
                            <span className="block text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 pi-data-number">
                              {formatDistanceMiles(dist)} away
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                        <span>Fleet: <strong className="pi-data-number font-semibold">{formatInteger(agency.installedFleet?.defibUnitsCount)}</strong> devices · {agency.installedFleet?.defibBrand?.slice(0, 14)}</span>
                        <span className="text-[#285EE8] font-semibold flex items-center gap-0.5">
                          Open 360 &rarr;
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

        </div>
      )}

      {/* API Key Configuration Modal */}
      {showKeyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Key className="w-4 h-4 text-amber-500" />
                Google Maps API Configuration
              </h3>
              <button
                onClick={() => setShowKeyModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Provide your Google Maps Platform API key with Maps JavaScript API enabled.
            </p>
            <input
              type="password"
              value={keyInputDraft}
              onChange={(e) => setKeyInputDraft(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#285EE8]"
            />
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={handleSaveCustomKey}
                className="px-4 py-2 bg-[#285EE8] text-white text-xs font-bold rounded-xl hover:bg-[#194BC8]"
              >
                Save &amp; Activate
              </button>
              <button
                type="button"
                onClick={() => setShowKeyModal(false)}
                className="text-xs text-slate-500 hover:text-slate-700"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
