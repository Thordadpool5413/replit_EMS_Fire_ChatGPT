import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import pinoHttp from 'pino-http';
import pino from 'pino';
import {setBaseUrl} from '../../../lib/api-client-react/src/custom-fetch';
import {getEmsRegistryMatches,getNriCountyContext,getAfgGrants,verifyProviderLive}
  from '../../../lib/api-client-react/src/generated/api';

// Actual public routers and generated frontend API client over loopback HTTP.
// Only the external upstream is substituted. No production calls, secrets or DB writes.
test('registry, county and funding API consumers conserve original values and distinguish unavailable from empty',async()=>{
 process.env.AI_INTEGRATIONS_GEMINI_BASE_URL='http://127.0.0.1:1';
 process.env.AI_INTEGRATIONS_GEMINI_API_KEY='ci-fixture-not-a-secret';
 const {default:ems}=await import('../src/routes/ems-registry');
 const {default:nri}=await import('../src/routes/nri-county-context');
 const {default:territory}=await import('../src/routes/territory');
 const app=express();
 app.use(pinoHttp({logger:pino({level:'silent'})}));
 app.use(express.json());
 app.use('/api',ems,nri,territory);
 const server=app.listen(0,'127.0.0.1');
 const realFetch=globalThis.fetch;
 try{
  await once(server,'listening');
  const addr=server.address();assert(addr&&typeof addr!=='string');
  const base='http://127.0.0.1:'+addr.port;setBaseUrl(base);
  let nppesMode='normal',femaMode='normal',countyMode='normal';
  const offsets:number[]=[];
  const npi='1234567893';
  const source={number:npi,enumeration_type:'NPI-2',basic:{organization_name:'CI Fixture EMS',last_updated:'2026-11-30'},
    addresses:[{address_purpose:'LOCATION',address_1:'10 Main St',city:'Fixture',state:'FL',postal_code:'32901'}],
    taxonomies:[{code:'341600000X',desc:'Ambulance',primary:true,state:'FL'}]};
  globalThis.fetch=async(input,init)=>{
   const url=new URL(typeof input==='string'?input:input instanceof URL?input.toString():input.url);
   if(url.origin===base)return realFetch(input,init);
   if(url.hostname==='npiregistry.cms.hhs.gov'){
    if(nppesMode==='malformed')return Response.json({message:'unavailable envelope'});
    if(nppesMode==='empty')return Response.json({result_count:0,results:[]});
    if(nppesMode==='fallback'&&url.searchParams.has('city'))return Response.json({result_count:0,results:[]});
    return Response.json({result_count:1,results:[source]});
   }
   if(url.hostname==='www.fema.gov'){
    if(femaMode==='malformed')return Response.json({message:'unexpected envelope'});
    return Response.json({NonDisasterAssistanceFirefighterGrants:femaMode==='empty'?[]:[
      {id:'fixture-award',awardNumber:'EMW-CI-1',vendorName:'CI Fixture EMS',vendorCity:'Fixture',
       vendorState:'FL',programName:'Assistance to Firefighters',awardAmount:0,fiscalYear:2024}]});
   }
   if(url.hostname==='services.arcgis.com'){
    const offset=Number(url.searchParams.get('resultOffset'));offsets.push(offset);
    const state=url.searchParams.get('where')?.includes("'CA'")?'CA':'FL';
    if(countyMode==='malformed')return Response.json({message:'invalid page'});
    const fips=state==='CA'?'06037':offset===0?'12009':'12011';
    const attrs={STCOFIPS:fips,STATEABBRV:state,COUNTY:'Fixture county',POPULATION:100,
      RISK_SCORE:0,EAL_VALT:1234,NRI_VER:'fixture',SOVI_SCORE:null};
    if(countyMode==='duplicate')return Response.json({features:[{attributes:attrs},{attributes:attrs}],exceededTransferLimit:false});
    return Response.json({features:[{attributes:attrs}],exceededTransferLimit:state==='FL'&&offset===0});
   }
   throw Error('Unapproved test upstream '+url.hostname);
  };
  nppesMode='fallback';
  const records=await getEmsRegistryMatches({agencyName:'CI Fixture EMS',stateCode:'FL',city:'Fixture'});
  assert.equal(records.status,'available');assert.equal(records.searchScope,'name_state');
  assert.equal(records.recordCount,1);assert.equal(records.records[0].npi,npi);
  assert.equal(records.records[0].addresses[0].line1,'10 Main St');
  assert.equal(records.records[0].taxonomies[0].code,'341600000X');
  nppesMode='normal';
  const matched=await verifyProviderLive({agencyName:'CI Fixture EMS',stateCode:'FL',city:'Fixture'});
  assert.equal(matched.outcome,'MATCHED');assert.equal(matched.verified,false);assert.equal(matched.npiNumber,npi);
  nppesMode='malformed';
  await assert.rejects(verifyProviderLive({agencyName:'CI Fixture EMS',stateCode:'FL'}),(e:unknown)=>(e as {status?:number}).status===502);
  const unavailable=await getEmsRegistryMatches({agencyName:'CI Fixture EMS',stateCode:'FL'});
  assert.equal(unavailable.status,'unavailable');
  nppesMode='empty';
  const absent=await verifyProviderLive({agencyName:'CI Fixture EMS',stateCode:'FL'});
  assert.equal(absent.outcome,'NOT_MATCHED');assert.equal(absent.verified,false);
  const awards=await getAfgGrants({stateCode:'FL',limit:10});
  assert.equal(awards.count,1);assert.equal(awards.awards[0].id,'fixture-award');
  assert.equal(awards.awards[0].federalShareAwarded,0);assert.equal(awards.awards[0].stateCode,'FL');
  femaMode='malformed';
  await assert.rejects(getAfgGrants({stateCode:'FL'}),(e:unknown)=>(e as {status?:number}).status===502);
  femaMode='empty';assert.equal((await getAfgGrants({stateCode:'FL'})).count,0);
  const geography=await getNriCountyContext({stateCode:'FL'});
  assert.deepEqual(offsets,[0,1]);assert.deepEqual(geography.records.map(r=>r.countyFips),['12009','12011']);
  assert.equal(geography.records[0].riskScore,0);assert.equal(geography.records[0].expectedAnnualLoss,1234);
  assert.equal(geography.records[0].socialVulnerabilityScore,null);
  countyMode='duplicate';await assert.rejects(getNriCountyContext({stateCode:'CA'}),(e:unknown)=>(e as {status?:number}).status===502);
  countyMode='malformed';await assert.rejects(getNriCountyContext({stateCode:'CA'}),(e:unknown)=>(e as {status?:number}).status===502);
  // Neither failed edition was cached as a successful empty or partial result.
  countyMode='normal';assert.equal((await getNriCountyContext({stateCode:'CA'})).records[0].countyFips,'06037');
 }finally{
  globalThis.fetch=realFetch;setBaseUrl(null);
  await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
 }
});
