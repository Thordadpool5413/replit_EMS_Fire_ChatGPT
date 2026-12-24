import { matchedWorkspaceAgency, savedDepartmentRef } from './matchedWorkspaceFacts';
import type { Agency } from '../types';
import test from 'node:test';
import assert from 'node:assert/strict';
import { departmentProfile, departmentAliases } from './departmentIdentity';
import { filterProviders, exactDirectoryProvider, attachDirectoryServiceEdition, type DirectoryProvider } from './providerCatalog';
import { countyViewport, worldPoint } from './countyMapProjection';
import { createReviewedRegistryAssociation, type RegistryIdentity } from './registryAccountLink';

test('a municipal fire and EMS service opens one profile from a license or billing record', () => {
  for (const [source, id, target] of [
    ['state-ems', '502', '19011'],
    ['state-ems', '518', '19052'],
    ['state-ems', '514', '19172'],
    ['registry', 'nppes:1265816391', '19172'],
  ] as const)
    assert.deepEqual(departmentProfile({ state: 'FL', source, id }), {
      state: 'FL',
      source: 'registry',
      id: 'usfa:FL:' + target,
    });
  assert.ok(departmentAliases('FL', 'FDID:FL:19172').includes('NPI:1265816391'));
});

test('a linked Massachusetts license is folded into its existing profile only when both listings are visible', () => {
  const license: DirectoryProvider = {
    ref: { state: 'MA', source: 'state-ems', id: 'AMB-3219' },
    name: 'Cambridge Fire Department', city: 'Cambridge', zip: '02138', county: '25017', kind: 'fire',
  };
  const fire: DirectoryProvider = {
    ref: { state: 'MA', source: 'registry', id: 'usfa:MA:17049' },
    name: 'Cambridge Fire Department', city: 'Cambridge', zip: '02138', county: '25017', kind: 'fire',
  };
  const scope = { category: 'all' as const };
  assert.deepEqual(filterProviders([license, fire], scope), [fire]);
  assert.deepEqual(filterProviders([license], scope), [license]);
});

test('a station municipality is paired with its own county when searching a combined department', () => {
  const row: DirectoryProvider = {
    ref: { source: 'neris', state: 'NY', id: 'FD1' },
    name: 'County Fire',
    city: 'Riverton',
    county: '36001',
    zip: '12345',
    kind: 'combined',
    aliases: ['Town Ambulance'],
    otherPlaces: [{ city: 'Kingston', county: '36003', basis: 'Reported station' }],
  };
  for (const category of ['ems', 'fire'] as const)
    assert.deepEqual(
      filterProviders([row], { category, countyFips: '36003', city: 'Kingston', query: 'Town Ambulance' }),
      [row],
    );
  assert.equal(
    filterProviders([row], { category: 'all', countyFips: '36001', city: 'Kingston' }).length,
    0,
  );
});

test('county imagery and marker coordinates fit on either side of the international date line', () => {
  const county = {
    centroid: { lat: 52, lng: -179.9 },
    bbox: [179.5, 51.8, -179.5, 52.2] as [number, number, number, number],
    geometry: {
      type: 'Polygon' as const,
      coordinates: [
        [
          [179.5, 51.8],
          [-179.5, 51.8],
          [-179.5, 52.2],
          [179.5, 52.2],
          [179.5, 51.8],
        ],
      ],
    },
  };
  const map = countyViewport(county, 1);
  assert.ok(map.tiles.length > 0 && map.tiles.length < 50);
  for (const lng of [179.5, -179.5]) {
    const [x, y] = map.project(worldPoint(52, lng, county.centroid.lng));
    assert.ok(x > 0 && x < 640 && y > 0 && y < 360);
  }
  for (const tile of map.tiles) {
    const [z, y, x] = tile.id.split('/').map(Number);
    assert.ok(x >= 0 && y >= 0 && x < 2 ** z && y < 2 ** z);
  }
});

test('saved accounts match the same department as the public license and keep generated or cross-state records separate', () => {
  const cocoa = {
    stateCode: 'FL',
    registryIdentity: {
      sourceName: 'State EMS',
      identifierKind: 'license',
      identifier: '518',
      stateCode: 'FL',
    },
    sourceRecordAssociations: [],
  } as unknown as Agency;
  assert.deepEqual(savedDepartmentRef(cocoa), { source: 'registry', state: 'FL', id: 'usfa:FL:19052' });
  assert.equal(savedDepartmentRef({ ...cocoa, stateCode: 'GA' }), undefined);
  assert.equal(savedDepartmentRef({ ...cocoa, dataProvenanceTier: 'generated_prospect' }), undefined);
});

test('a Massachusetts license reaches private profile data only after an explicit source association', () => {
  const license: RegistryIdentity = {
    sourceName: 'State EMS',
    identifierKind: 'license',
    identifier: 'AMB-3219',
    stateCode: 'MA',
    name: 'Cambridge Fire Department',
    city: 'Cambridge',
    headquartersState: 'MA',
    postalCode: '02138',
    licenseStatus: 'Current',
    serviceLevel: 'ALS - Paramedic',
    licenseIssuedAt: '2020-01-01',
    licenseExpiresAt: '2027-01-01',
    sourceUrl: 'https://www.mass.gov/info-details/find-an-ambulance-service-in-massachusetts',
    sourceDate: '2026-11-28',
    retrievedAt: '2026-11-28',
  };
  const fire = {
    id: 'cambridge-fire',
    name: 'Cambridge Fire Department',
    stateCode: 'MA',
    registryIdentity: {
      sourceName: 'USFA NFDR',
      identifier: '17049',
      stateCode: 'MA',
      name: 'Cambridge Fire Department',
      sourceUrl: 'https://apps.usfa.fema.gov/registry/search',
      retrievedAt: '2026-11-28',
    },
    sourceRecordAssociations: [],
  } as unknown as Agency;
  const licenseOnly = {
    ...fire,
    registryIdentity: license,
  } as unknown as Agency;

  assert.equal(matchedWorkspaceAgency(
    { state: 'MA', source: 'state-ems', id: 'AMB-3219' },
    [licenseOnly],
  ), undefined);

  const association = createReviewedRegistryAssociation(license, fire, 'Reviewed exact license and FDID records', [fire]);
  const linked = { ...fire, sourceRecordAssociations: [association] };
  assert.equal(matchedWorkspaceAgency(
    { state: 'MA', source: 'state-ems', id: 'AMB-3219' },
    [linked],
  ), linked);
});

test('statewide county review includes only profiles without either a recorded county or a documented service area', () => {
  const row: DirectoryProvider = {
    ref: { source: 'registry', state: 'VA', id: 'usfa:VA:01300' },
    name: 'Arlington County Fire Department', city: 'Arlington', county: '', zip: '22201', kind: 'combined',
  };
  const withServiceArea = {
    ...row,
    otherPlaces: [{ county: '51610', city: 'Falls Church', basis: 'Documented fire and EMS service agreement' }],
  };
  assert.deepEqual(filterProviders([row, withServiceArea], { category: 'all', unassignedOnly: true }), [row]);
  assert.deepEqual(filterProviders([row, withServiceArea], { category: 'ems', countyFips: '51610' }), [withServiceArea]);
});

test('private records resolve to one saved account on both fire and EMS routes', () => {
  const source = { state: 'FL', source: 'state-ems', id: '518' } as const;
  const cocoa = {
    id: 'cocoa',
    stateCode: 'FL',
    registryIdentity: {
      sourceName: 'State EMS', identifierKind: 'license', identifier: '518', stateCode: 'FL',
    },
    sourceRecordAssociations: [],
  } as unknown as Agency;
  assert.equal(matchedWorkspaceAgency(source, [cocoa]), cocoa);
  assert.equal(matchedWorkspaceAgency(departmentProfile(source), [cocoa]), cocoa);
  assert.equal(matchedWorkspaceAgency(source, [cocoa, { ...cocoa, id: 'second-cocoa' }]), undefined);
  assert.equal(matchedWorkspaceAgency(source, [{ ...cocoa, stateCode: 'TX' }]), undefined);
  assert.equal(matchedWorkspaceAgency(source, [{ ...cocoa, dataProvenanceTier: 'generated_prospect' }]), undefined);
});


test('conflicting counties can find the same profile while headquarters stays unassigned', () => {
  const row: DirectoryProvider = {
    ref: { state: 'IL', source: 'registry', id: 'usfa:IL:KB163' },
    name: 'Cabery Area Fire Protection District', city: 'Cabery', zip: '60919', county: '',
    kind: 'fire', countyConflict: { registry: '17091', streetMatch: '17053' },
  };
  assert.deepEqual(filterProviders([row], { category: 'all', countyFips: '17091' }), [row]);
  assert.deepEqual(filterProviders([row], { category: 'all', countyFips: '17053' }), [row]);
  assert.deepEqual(filterProviders([row], { category: 'all', unassignedOnly: true }), [row]);
  assert.deepEqual(filterProviders([row], { category: 'all', countyFips: '17095' }), []);
  // Evidence counts are scoped to existing county associations, not candidate counties.
  for(const countyFips of ['17091','17053'])assert.deepEqual(filterProviders([row],{category:'all',countyFips,documentedCountyOnly:true}),[]);
  const withStation={...row,otherPlaces:[{county:'17091',city:'Cabery',basis:'Reported station'}]};
  assert.deepEqual(filterProviders([withStation],{category:'all',countyFips:'17091',documentedCountyOnly:true}),[withStation]);
  assert.deepEqual(filterProviders([withStation],{category:'all',countyFips:'17053',documentedCountyOnly:true}),[]);
  assert.deepEqual(filterProviders([row],{category:'all',documentedCountyOnly:true}),[row]);
  assert.equal(row.point, undefined);
});

test('partial provider evidence requires a unique exact directory route, not a name or alias',()=>{
  const row:DirectoryProvider={ref:{state:'FL',source:'registry',id:'usfa:FL:19052'},name:'Cocoa Fire',city:'Cocoa',zip:'32922',county:'12009',kind:'combined'};
  assert.equal(exactDirectoryProvider([row],row.ref),row);
  assert.equal(exactDirectoryProvider([row,row],row.ref),undefined);
  assert.equal(exactDirectoryProvider([row],{...row.ref,state:'GA'}),undefined);
  assert.equal(exactDirectoryProvider([row],{state:'FL',source:'state-ems',id:'518'}),undefined);
  assert.equal(exactDirectoryProvider(undefined,row.ref),undefined);
  assert.equal(exactDirectoryProvider([row],undefined),undefined);
});

test('geographic directory service filters preserve reported pairings and unknowns',()=>{
 const original={original:'ALS NO TRANSPORT',source:'NERIS',url:'https://www.usfa.fema.gov/',date:'2026-12-01',basis:'neris-reported' as const};
 const row:DirectoryProvider={ref:{state:'FL',source:'registry',id:'usfa:FL:1'},name:'County Fire',city:'A',zip:'12345',county:'12001',kind:'fire',
   otherPlaces:[{county:'12003',city:'B',basis:'Reported station'}],
   serviceClassification:{clinical:['ALS','BLS'],transport:['Transport','Nontransport'],noMedicalReported:false,conflictingMedicalScope:false,communityParamedicine:false,
    observations:[{...original,clinical:['ALS'],transport:['Nontransport']},{...original,original:'BLS TRANSPORT',clinical:['BLS'],transport:['Transport']}]}};
 const unknown:DirectoryProvider={...row,ref:{...row.ref,id:'usfa:FL:2'},serviceClassification:{clinical:[],transport:[],noMedicalReported:false,conflictingMedicalScope:false,communityParamedicine:false,observations:[]}};
 const unavailable:DirectoryProvider={...unknown,ref:{...row.ref,id:'usfa:FL:3'},serviceClassification:undefined};
 const noMedical:DirectoryProvider={...unknown,ref:{...row.ref,id:'usfa:FL:4'},serviceClassification:{...unknown.serviceClassification!,noMedicalReported:true,observations:[{...original,original:'NO MEDICAL',noMedical:true}]}};
 const rows=[row,unknown,unavailable,noMedical],scope={category:'all' as const,countyFips:'12003'};
 const select=(clinical:string,transport:string,context:'all'|'unreported'|'no-medical'|'fire-medical'='all')=>filterProviders(rows,{...scope,serviceFilter:{clinical,transport,context}});
 assert.deepEqual(select('ALS','Nontransport'),[row]);
 assert.deepEqual(select('BLS','Transport'),[row]);
 assert.deepEqual(select('ALS','Transport'),[]);
 assert.deepEqual(select('all','all','fire-medical'),[row]);
 assert.deepEqual(select('all','all','unreported'),[unknown]);
 assert.deepEqual(select('all','all','no-medical'),[noMedical]);
 assert.deepEqual(select('unknown','unknown'),[unknown,noMedical]);
 assert.equal(filterProviders(rows,{...scope,countyFips:'12005',serviceFilter:{clinical:'ALS',transport:'all',context:'all'}}).length,0);
 assert.equal(filterProviders(rows,scope).length,4);
});

test('separate classification edition binds only the full exact directory population',()=>{
 const row:DirectoryProvider={ref:{state:'FL',source:'registry',id:'usfa:FL:1'},name:'Test',city:'A',zip:'12345',county:'12001',kind:'fire'};
 const s={clinical:[],transport:[],noMedicalReported:false,conflictingMedicalScope:false,communityParamedicine:false,observations:[]};
 const edition={schemaVersion:1 as const,state:'FL',byRoute:{'registry/usfa:FL:1':s}};
 assert.deepEqual(attachDirectoryServiceEdition([row],'FL',edition),[{...row,serviceClassification:s}]);
 assert.equal(row.serviceClassification,undefined);
 assert.throws(()=>attachDirectoryServiceEdition([row],'GA',edition),/Unexpected/);
 assert.throws(()=>attachDirectoryServiceEdition([row],'FL',{...edition,byRoute:{'registry/usfa:FL:other':s}}),/Unexpected/);
 assert.throws(()=>attachDirectoryServiceEdition([row,row],'FL',edition),/Unexpected/);
 assert.throws(()=>attachDirectoryServiceEdition([row],'FL',{...edition,byRoute:{'registry/usfa:FL:1':{...s,clinical:['ALS']}}}),/summary/);
});

test('EMS service search includes reported Fire capabilities without relabeling organizations', () => {
  const base: DirectoryProvider = {
    ref: {state:'FL',source:'registry',id:'usfa:FL:test'}, name:'County Fire',
    city:'Example', zip:'12345', county:'12009', kind:'fire',
  };
  const empty = {clinical:[],transport:[],communityParamedicine:false,noMedicalReported:false,conflictingMedicalScope:false,observations:[]};
  const fire: DirectoryProvider = {...base, serviceClassification:{
    ...empty,clinical:['ALS','BLS'],transport:['Transport','Nontransport'],
    observations:[
      {basis:'neris-reported',source:'Report',url:'https://example.org',date:null,original:'ALS TRANSPORT',clinical:['ALS'],transport:['Transport']},
      {basis:'neris-reported',source:'Report',url:'https://example.org',date:null,original:'BLS NO TRANSPORT',clinical:['BLS'],transport:['Nontransport']},
    ],
  }};
  const scope = {category:'ems' as const, countyFips:'12009'};
  const rows = [fire, base, {...base,serviceClassification:empty},
    {...base,serviceClassification:{...empty,noMedicalReported:true}}];
  assert.deepEqual(filterProviders(rows,scope),[fire]);
  const serviceFilter = {clinical:'ALS',transport:'Transport',context:'all' as const};
  assert.deepEqual(filterProviders(rows,{...scope,serviceFilter}),[fire]);
  assert.deepEqual(filterProviders(rows,{...scope,serviceFilter:{...serviceFilter,clinical:'BLS'}}),[]);
  assert.deepEqual(filterProviders(rows,{...scope,serviceFilter:{...serviceFilter,context:'ems-only'}}),[]);
  assert.equal(fire.kind,'fire');
});

test('city matches precede additional locations and scattered terms without changing inputs',()=>{
 const row=(id:string,name:string,city:string):DirectoryProvider=>({ref:{source:'registry',state:'FL',id},name,city,zip:'33401',county:'12099',kind:'fire'});
 const rows=[row('1','West Fire','Palm Beach'),{...row('2','A Fire','Elsewhere'),otherPlaces:[{city:'West Palm Beach',county:'12099',basis:'Station'}]},row('3','Z Fire','West Palm Beach')];
 assert.deepEqual(filterProviders(rows,{category:'all',query:'west  palm beach'}).map(r=>r.ref.id),['3','2','1']);
 assert.deepEqual(rows.map(r=>r.ref.id),['1','2','3']);
});
