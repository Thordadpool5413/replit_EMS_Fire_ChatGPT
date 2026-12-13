import { Router,type IRouter } from 'express';
import { createFemaDiscoveryService,parseDiscoveryQuery } from '../lib/publicIntelligenceDiscovery';
import {createFederalDiscoveryService} from '../lib/federalSpendingDiscovery';
import {parseFederalQuery} from '../lib/federalDiscoveryContract';
import {createMunicipalDiscoveryService} from '../lib/municipalSpendingDiscovery';
import {parseMunicipalQuery} from '../lib/municipalDiscoveryContract';
import {authorizedSamGateway,readSamConfig,createSamDiscoveryService,SamDiscoveryError} from '../lib/samSolicitationDiscovery';
import {parseSamQuery} from '../lib/samDiscoveryContract';
import {createNationalProcurementService} from '../lib/nationalProcurementCollector';
import {nationalStates} from '../lib/nationalProcurementContract';
import {createLocalProcurementService} from '../lib/localProcurementCollector';
import {localStates,localScopeIds} from '../lib/localProcurementContract';
import {createRecurringDiscoveryService} from '../lib/recurringDiscoveryService';
import {createChicagoDiscoveryService} from '../lib/chicagoDiscovery';
import {parseChicagoQuery} from '../lib/chicagoDiscoveryContract';
import {fetchNppesLocation,fetchCensusLocation,boundedLocationService} from '../lib/providerLocation';
import {validNpi,parseStreetAddress,isPhysicalStreet,addressKey} from '../lib/providerLocationContract';
import {fetchCmsAmbulanceEvidence, type CmsAmbulanceYear} from '../lib/cmsAmbulanceEvidence';
import {fetchNppesPracticeEvidence} from '../lib/nppesPracticeEvidence';
const router:IRouter=Router();
const discover=createFemaDiscoveryService();
router.get('/discovery/fema',async(req,res)=>{
 res.set('Cache-Control','no-store');
 const q=parseDiscoveryQuery(req.query);
 if(!q){res.status(400).json({error:'Choose a valid state, fiscal year (2010 or later), and page offset.'});return;}
 try{res.json(await discover(q));}
 catch(error){
  req.log.warn({err:error},'Public grant discovery unavailable');
  res.status(502).json({error:'OpenFEMA discovery is unavailable or its response could not be verified. No records were inferred.'});
 }
});
const federal=createFederalDiscoveryService();
router.get('/discovery/federal',async(req,res)=>{
 res.set('Cache-Control','no-store');
 const q=parseFederalQuery(req.query);
 if(!q){res.status(400).json({error:'Choose a valid recipient state, start year, topic and page.'});return;}
 try{res.json(await federal(q));}catch(error){req.log.warn({err:error},'Federal award discovery unavailable');res.status(502).json({error:'USAspending discovery is unavailable or returned an invalid response. No awards were inferred.'});}
});
const municipal=createMunicipalDiscoveryService();
router.get('/discovery/municipal',async(req,res)=>{
 res.set('Cache-Control','no-store');
 const q=parseMunicipalQuery(req.query);
 if(!q){res.status(400).json({error:'Choose a supported municipal source, topic, publication window and page.'});return;}
 try{res.json(await municipal(q));}catch(error){req.log.warn({err:error},'Municipal notice discovery unavailable');res.status(502).json({error:'City Record discovery is unavailable or returned an invalid response. No procurement records were inferred.'});}
});
const samConfig=readSamConfig(process.env);
const sam=samConfig?createSamDiscoveryService(samConfig):undefined;
router.get('/discovery/sam',async(req,res)=>{
 res.set('Cache-Control','no-store');
 if(!sam||!samConfig){res.status(503).json({error:'SAM.gov discovery is not configured.'});return;}
 if(!authorizedSamGateway(samConfig,req.get('x-atlas-sam-gateway-token'),req.get('sec-fetch-site'))){res.status(403).json({error:'An authorized gateway is required.'});return;}
 const q=parseSamQuery(req.query);
 if(!q){res.status(400).json({error:'Choose a supported notice type, title topic, location and page.'});return;}
 try{res.json(await sam(q));}catch(error){
  // Do not log the upstream error, URL, response or API key.
  if(error instanceof SamDiscoveryError&&error.category==='quota'){res.status(429).json({error:'SAM.gov request budget reached.'});return;}
  req.log.warn('SAM.gov discovery unavailable');res.status(502).json({error:'SAM.gov could not confirm a notice page. No records were inferred.'});
 }
});
const recurringFeed=createRecurringDiscoveryService(),nationalProcurement=createNationalProcurementService(),localProcurement=createLocalProcurementService();
router.get('/discovery/feed',async(req,res)=>{
 res.set('Cache-Control','no-store');
 try{
  const local=req.query.local;
  if(local!==undefined){if(typeof local!=='string'||!localStates.includes(local)||Object.keys(req.query).length!==1){res.status(400).json({error:'Valid local jurisdiction required.'});return;}if(!localScopeIds(local).length){res.status(404).json({error:'No direct local source adapter configured for this jurisdiction.'});return;}res.json(await localProcurement(local));return;}
  const state=req.query.state;
  if(state!==undefined){if(typeof state!=='string'||!nationalStates.includes(state)||Object.keys(req.query).length!==1){res.status(400).json({error:'Valid national jurisdiction required.'});return;}res.json(await nationalProcurement(state));return;}
  res.json(await recurringFeed());
 }catch{req.log.warn('Recurring public discovery feed unavailable');res.status(502).json({error:'Discovery feed unavailable or invalid. No new records were inferred.'});}
});
const chicago=createChicagoDiscoveryService();
router.get('/discovery/chicago',async(req,res)=>{
 res.set('Cache-Control','no-store');const q=parseChicagoQuery(req.query);
 if(!q){res.status(400).json({error:'Choose a supported contract topic, approval window and page.'});return;}
 try{res.json(await chicago(q));}catch{req.log.warn('Chicago contract discovery unavailable');res.status(502).json({error:'Chicago contract source unavailable or invalid. No records were inferred.'});}
});
const npiAddress=boundedLocationService((npi:string)=>fetchNppesLocation(npi),npi=>npi);
const streetLocation=boundedLocationService(fetchCensusLocation,addressKey);
router.get('/discovery/provider-address',async(req,res)=>{
 res.set('Cache-Control','no-store');const npi=req.query.npi;
 if(!validNpi(npi)||Object.keys(req.query).length!==1){res.status(400).json({error:'Valid organization NPI required.'});return;}
 try{res.json(await npiAddress(npi));}catch{req.log.warn('Provider address lookup unavailable');res.status(502).json({error:'Public registry address unavailable.'});}
});
router.get('/discovery/address-location',async(req,res)=>{
 res.set('Cache-Control','no-store');const a=parseStreetAddress(req.query);
 if(!a||!a.zip||Object.keys(req.query).some(k=>!['street','city','state','zip'].includes(k))||!isPhysicalStreet(a.street)){res.status(400).json({error:'A complete physical street address is required.'});return;}
 try{res.json(await streetLocation(a));}catch{req.log.warn('Street location lookup unavailable');res.status(502).json({error:'Street location service unavailable.'});}
});
const cmsAmbulance=boundedLocationService(
 ({ npi, year }: { npi: string; year: CmsAmbulanceYear })=>fetchCmsAmbulanceEvidence(npi,fetch,Date.now,year),
 ({npi,year})=>npi+':'+year,
);
router.get('/discovery/cms-ambulance-services',async(req,res)=>{
 res.set('Cache-Control','no-store');const npi=req.query.npi;
 const rawYear = req.query.year;
 const year = rawYear === '2023' ? 2023 : 2024;
 if(!validNpi(npi)||Object.keys(req.query).some(key=>key!=='npi'&&key!=='year')||
  (rawYear!==undefined&&rawYear!=='2023'&&rawYear!=='2024')){
  res.status(400).json({error:'Valid NPI and supported reporting year required.'});return;
 }
 try{res.json(await cmsAmbulance({npi,year}));}catch{req.log.warn('CMS public ambulance service lookup unavailable');res.status(502).json({error:'CMS service evidence unavailable; no records inferred.'});}
});
const nppesPractice=boundedLocationService((npi:string)=>fetchNppesPracticeEvidence(npi),npi=>npi);
router.get('/discovery/nppes-practice-locations',async(req,res)=>{
 res.set('Cache-Control','no-store');const npi=req.query.npi;
 if(!validNpi(npi)||Object.keys(req.query).length!==1){res.status(400).json({error:'Valid organization NPI required.'});return;}
 try{res.json(await nppesPractice(npi));}catch{req.log.warn('NPPES practice location evidence unavailable');res.status(502).json({error:'NPPES location evidence unavailable; no addresses inferred.'});}
});
export default router;
