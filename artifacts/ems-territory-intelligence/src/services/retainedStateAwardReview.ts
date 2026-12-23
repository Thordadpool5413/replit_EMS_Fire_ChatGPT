import type { ReviewedStateAwardLink, StateEmsAward } from '../data/stateEmsAwardTypes';

// Individual document/row decisions. Never reuse a recipient across years or
// derive an identifier from a candidate count. Each amount is in USD cents.
const fl='FL:sha256:d81ae05dac8db6f1e8384955daaf5e6f7537ce832061751873bd6c23fd42353d';
const va='VA:sha256:bdb16879c38f41d22e1d6e21bc310872d68a67c895ae20b62abd8f017398e409';
const equipment='ID:sha256:5cbc79aaef5e45da97d422b1fad2211a3379777254682f148a3c6cb2913d02ba';
const vehicles='ID:sha256:69fbb80ffe27ceaba58581ce78f3ae2bee59cfcea3ff80a3fc0e1ec40539b69b';
const next='ID:sha256:c66b6d78c24a45ac2f16f16b769e4e2ba3cc8975b78a1c4db6edebd4680fe9f4';
type Decision=[string,string,string,string,string,number,number,string?];
function items(code:string,key:string,name:string,city:string,page:number,...amounts:number[]):Decision[]{
 return amounts.map((amount,i)=>[va,code+'/06-26:item-'+(i+1),key,name,city,page,amount]);
}
const decisions:Decision[]=[
 [fl,'row-4','STATE-EMS:FL:license:703','Calhoun Liberty Hospital Association','Blountstown',1,3084350],
 [fl,'row-9','FDID:FL:12012','Eustis Fire Department','Eustis',1,1288890],
 [fl,'row-11','STATE-EMS:FL:license:2001','Gadsden County Ems','Quincy',1,925484],
 [fl,'row-18','FDID:FL:25042','Jackson County Fire Rescue','Marianna',1,35946000],
 [fl,'row-27','FDID:FL:38071','Marathon Fire Rescue','Marathon',1,120669],
 [fl,'row-28','FDID:FL:18122','Matlacha/Pine Island Fire Control District','Bokeelia',1,1717118],
 [fl,'row-35','FDID:FL:06301','Palm Beach County Fire Rescue','West Palm Beach',1,3389411],
 [fl,'row-41','FDID:FL:03072','Tampa Fire Rescue','Tampa',2,1246859],
 [equipment,'equipment-35','NERIS:FD16039753','Prairie QRU & Fire, Inc.','Mountain Home',1,87500],
 [vehicles,'vehicles-FY2026-1','NPI:1053801035','EAST BOISE COUNTY AMBULANCE DISTRICT','Idaho City',7,21875000,'Boise'],
 [vehicles,'vehicles-FY2026-6','NPI:1881582195','MARSING AMBULANCE EMS DISTRICT','Marsing',7,8786800,'Owyhee'],
 [vehicles,'vehicles-FY2022-3','NPI:1053801035','EAST BOISE COUNTY AMBULANCE DISTRICT','Idaho City',11,14000000,'Boise'],
 [next,'equipment-10','NPI:1053801035','EAST BOISE COUNTY AMBULANCE DISTRICT','Idaho City',1,2402784],
 [next,'equipment-21','NPI:1881582195','MARSING AMBULANCE EMS DISTRICT','Marsing',1,4000000],
 ...items('CP-C06','NPI:1346238797','CLINTWOOD VOLUNTEER RESCUE SQUAD INC','Clintwood',8,287070,232679,671118,402123),
 ...items('SC-C04','NERIS:FD51049612','Cumberland Fire and EMS','Cumberland',9,3771450,7968526),
 ...items('PI-C02','NPI:1851671606','DANVILLE LIFE SAVING AND FIRST AID CREW INC','Danville',9,1950750),
 ...items('RA-C03','NPI:1992500821','FREDERICKSBURG RESCUE SQUAD','Fredericksburg',9,3000000),
 ...items('SC-C02','FDID:VA:14702','Hampden-Sydney Volunteer Fire Department, Inc.','Farmville',11,135299,568493),
 [va,'SC-C02/06-26:item-3','FDID:VA:14702','Hampden-Sydney Volunteer Fire Department, Inc.','Farmville',12,1281140],
 [va,'SC-C02/06-26:item-4','FDID:VA:14702','Hampden-Sydney Volunteer Fire Department, Inc.','Farmville',12,173953],
 ...items('SS-C01','FDID:VA:08306','North Halifax Volunteer Fire Department','Nathalie',22,25117260,3000000),
 ...items('RA-C02','NERIS:FD51137201','Orange County Department of Fire & EMS','Orange',24,1223750),
 ...items('SS-C04','NPI:1093700742','SOUTHSIDE RESCUE SQUAD INC','South Hill',27,5551850),
];
// These reviews pin the printed recipient and purpose to a particular row.
// No abbreviation or corporate suffix is removed during automatic matching.
const printedDecisions:[string,string,string,string,string,number,number,string,string][]=[
 [fl,"row-12","STATE-EMS:FL:license:2301","Gulf County Emergency Medical Services","Port Saint Joe",1,8160331,"Gulf County EMS","Stryker Stretchers"],
 [fl,"row-22","STATE-EMS:FL:license:3703","Leon County Emergency Medical Services","Tallahassee",1,1364850,"Leon County EMS","CPR Anytime Kits"],
 [fl,"row-26","NPI:1639271885","Manatee County Emergency Medical Services","BRADENTON",1,2240175,"Manatee County EMS","Helmets, Visors, Decals"],
 [fl,"row-34","STATE-EMS:FL:license:4819","City Of Ocoee Fire Department","Ocoee",1,820800,"Ocoee Fire Department","Ballistic Vests and Helmets"],
 [va,"ES-C03/06-26:item-1","NERIS:FD51001020","Accomack County Department of Public Safety","Parksley",1,16500000,"ACCOMACK CO DEPT OF PUBLIC SAFETY","1 Ford E-450/Type III Ambulance"],
 [va,"ES-C03/06-26:item-2","NERIS:FD51001020","Accomack County Department of Public Safety","Parksley",1,1450000,"ACCOMACK CO DEPT OF PUBLIC SAFETY","1 Stryker Power-Pro 2 HC Cot"],
 [va,"ES-C03/06-26:item-3","NERIS:FD51001020","Accomack County Department of Public Safety","Parksley",1,1366878,"ACCOMACK CO DEPT OF PUBLIC SAFETY","1 Stryker MTS Power Load System"],
 [va,"MT-C02/06-26:item-1","NPI:1144323478","BLAND COUNTY VOLUNTEER RESCUE SQUAD, INC.","BLAND",3,4060000,"BLAND COUNTY VOLUNTEER RESCUE SQUAD","2 Stryker Power Pro 2"],
 [va,"MT-C02/06-26:item-2","NPI:1144323478","BLAND COUNTY VOLUNTEER RESCUE SQUAD, INC.","BLAND",3,720129,"BLAND COUNTY VOLUNTEER RESCUE SQUAD","2 Stair-Pro model 6252"],
 [va,"SS-C03/06-26:item-1","NPI:1740230705","HALIFAX COUNTY RESCUE SQUAD, INC","SOUTH BOSTON",11,14349069,"HALIFAX COUNTY RESCUE SQUAD","1 2026 Ram Type 1 Ambulance"],
 [va,"SS-C03/06-26:item-2","NPI:1740230705","HALIFAX COUNTY RESCUE SQUAD, INC","SOUTH BOSTON",11,3000000,"HALIFAX COUNTY RESCUE SQUAD","1 Stryker Power Load/ Stretcher"],
 [va,"CP-C03/06-26:item-1","NPI:1215975982","HAYSI RESCUE SQUAD, INC.","HAYSI",12,4200000,"HAYSI RESCUE SQUAD","1 Stryker Power Load System"],
 [va,"CP-C03/06-26:item-2","NPI:1215975982","HAYSI RESCUE SQUAD, INC.","HAYSI",12,25200000,"HAYSI RESCUE SQUAD","1 Type 1 4x4 Ambulance"],
 [va,"CP-C04/06-26:item-1","NPI:1184690372","LEBANON LIFESAVING CREW INCORPORATED","LEBANON",19,1247042,"LEBANON LIFE SAVING CREW","1 Genesis S54-SL3 eForce Spreade"],
 [va,"CP-C04/06-26:item-2","NPI:1184690372","LEBANON LIFESAVING CREW INCORPORATED","LEBANON",19,1079222,"LEBANON LIFE SAVING CREW","1 Genesis SC240-SL3 Cutter 28V"],
 [equipment,"equipment-27","NPI:1235335415","MARSING AMBULANCE SERVICE INC","MARSING",1,3380697,"Marsing Ambulance Service","Power Gurney"],
];
const printed=new Map(printedDecisions.map(([doc,id,key,name,city,page,cents,recipient,purpose])=>
 [doc+':'+id,{decision:[doc,id,key,name,city,page,cents] as Decision,recipient,purpose}] as const));
const byRecord=new Map(decisions.map(d=>[d[0]+':'+d[1],d]));
const label=(name:string)=>name.toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim();
function reference(key:string){
 if(key.startsWith('NPI:'))return 'https://npiregistry.cms.hhs.gov/provider-view/'+key.slice(4);
 if(key.startsWith('NERIS:'))return 'https://services5.arcgis.com/lPbcyJOcoLyZmvo6/arcgis/rest/services/NERIS%20Public%20Fire%20Departments/FeatureServer';
 if(key.startsWith('STATE-EMS:'))return 'https://www.floridahealth.gov/wp-content/uploads/2025/08/ems-providers.pdf';
 return 'https://apps.usfa.fema.gov/registry/search';
}
export function retainedAwardReview(row:StateEmsAward):ReviewedStateAwardLink|undefined{
 const exact=printed.get(row.recordId);
 const decision=exact?.decision??byRecord.get(row.recordId);
 if(!decision)return;
 const [doc,id,providerKey,providerName,city,page,cents,county]=decision;
 if(row.documentId!==doc||row.rowId!==id||row.state!==doc.slice(0,2)||row.page!==page||
    row.reportedAward!==cents/100||row.reportedCounty!==county||(exact?row.recipient!==exact.recipient||row.purpose!==exact.purpose:label(row.recipient)!==label(providerName))||
    row.status!=='Awarded'||row.duplicateOf||row.supersedes)return;
 const source=providerKey.startsWith('NPI:')?'NPPES ambulance organization':providerKey.startsWith('FDID:')?'USFA department':
  providerKey.startsWith('NERIS:')?'NERIS department':'Florida EMS license';
 return {recordId:row.recordId,providerKey,providerName,reviewedOn:exact?'2026-12-23':'2026-12-21',
   evidenceUrls:[row.sourceUrl+'#page='+page,reference(providerKey)],
   method:(exact?'Printed recipient “'+exact.recipient+'” corresponds to “'+providerName+'”. ':'')+'Retained recipient review for '+id+' matched the full named recipient to the '+source+' '+providerKey+
    ' in '+city+', '+row.state+'. '+(county?'The award also names '+county+' County. ':'')+
    'This identifies a grant recipient only. Confirm purchasing authority, payment, delivery and equipment in service separately.'};
}
export function retainedAwardMatches(row:StateEmsAward,link:ReviewedStateAwardLink){
 if(!byRecord.has(row.recordId)&&!printed.has(row.recordId))return true;
 const expected=retainedAwardReview(row);
 return expected?.providerKey===link.providerKey&&expected.providerName===link.providerName&&
  expected.evidenceUrls[0]===link.evidenceUrls[0];
}
