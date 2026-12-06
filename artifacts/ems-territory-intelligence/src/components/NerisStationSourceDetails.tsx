import React from 'react';
import {nerisCatalogDate,type NerisCatalogDepartment,type NerisCatalogStation} from '../services/nerisStationCatalog';
import type {NerisMapRow} from '../services/nerisStationMap';

/** Same retained station-native fields for provider, county/municipality and map consumers. */
export function NerisStationSourceDetails({station:s,parentState}:{station:NerisCatalogStation|NerisMapRow;parentState:string}){
 const v=(value:string|number|null)=>value==null||value===''?'Not reported':String(value);
 return <details className="min-w-0 break-words text-xs" data-station-source-record={s.id}><summary>Original station evidence and reporting scope</summary>
 <dl data-source-grain="neris-station-native">
 {([
 ['Native station ID',s.id],['Source object ID',s.oid],['Reported station name',s.name],['Native parent ID',s.parentId],['Parent department state',parentState],
 ['Address line 1',s.address[0]],['Address line 2',s.address[1]],['Reported city / locality',s.address[2]],['Reported station state',s.address[3]],['ZIP',s.address[4]],
 ['Source latitude',s.coordinates?.[0]??null],['Source longitude',s.coordinates?.[1]??null],
 ['Export timestamp',s.exportDate===null?null:new Date(s.exportDate).toISOString()+' (epoch ms '+s.exportDate+')'],
 ['Retained snapshot retrieved (UTC)',nerisCatalogDate],['Shared source point',s.sharedPoint?'Yes':'No'],['Physical street format flag',s.physicalStreetFormat?'Yes':'No'],['Parent name conflict',s.parentNameConflict?'Yes':'No']
 ] as const).map(([label,value])=><React.Fragment key={label}><dt>{label}</dt><dd>{v(value)}</dd></React.Fragment>)}
 {'countyBasis' in s&&<><dt>Derived point county FIPS</dt><dd>{v(s.countyFips)}</dd><dt>County assignment basis</dt><dd>{s.countyBasis}</dd></>}
 </dl><p>Source-reported location only. A locality or point county is not an incorporated jurisdiction or service territory. Department-wide incident counts, staffing, units and capabilities are not station-level observations. Parent and operating status require validation.</p>
 </details>;
}

export function NerisDepartmentSourceDetails({department:d}:{department:NerisCatalogDepartment}){
 const v=(value:string|number|null)=>value==null||value===''?'Not reported':String(value);
 return <details className="min-w-0 break-words text-xs" data-department-source-record={d.id}><summary>Original parent department identity and location</summary>
 <dl>{([
 ['Native department ID',d.id],['Source object ID',d.oid],['Reported department name',d.name],['Reported department state',d.state],
 ['Address line 1',d.address[0]],['Address line 2',d.address[1]],['Reported city / locality',d.address[2]],['Address state',d.address[3]],['ZIP',d.address[4]],
 ['Source latitude',d.coordinates?.[0]??null],['Source longitude',d.coordinates?.[1]??null],
 ['Export timestamp',d.exportDate===null?null:new Date(d.exportDate).toISOString()+' (epoch ms '+d.exportDate+')'],['Reported station count',d.reportedStationCount],
 ['Reported department type',d.departmentType],['Reported entity type',d.entityType],['Retained snapshot retrieved (UTC)',nerisCatalogDate]
 ] as const).map(([label,value])=><React.Fragment key={label}><dt>{label}</dt><dd>{v(value)}</dd></React.Fragment>)}</dl>
 <p>Parent catalog values and separately listed child stations are distinct; a discrepancy does not establish missing facilities or current operating status.</p></details>;
}
