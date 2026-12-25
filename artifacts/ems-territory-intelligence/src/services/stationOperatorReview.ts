import type {DirectoryProvider} from './providerCatalog';
import type {ResearchCandidate} from './providerResearchCandidates';
import {stationReview} from './relationshipResolution';
import {stationHistorySource,type StationSourceObservation} from './stationHistory';

type Account=Pick<DirectoryProvider,'ref'|'name'|'city'>;
type Topic='Company and parent'|'District and department'|'Named site'|'Service name'|'Operating name';
export type StationOperatorLead={
  scope:'unresolved'; id:string; fdid:string; topic:Topic;
  name:string; address:string; date:string; contactDate?:string; archiveService?:string;
  source:{label:string;date:string;url:string};
  title:string; role:string; reason:string; ask:string; request:string;
};

// The wording chooses a question, never a stronger identity or operating claim.
function operatorTopic(archive:string,account:string):Topic {
  const company=/\b(?:company|hose|co)\b/i;
  if(company.test(archive)&&!company.test(account))return 'Company and parent';
  if(/district/i.test(archive)!==/district/i.test(account))return 'District and department';
  if(/\b(?:station|engine|ladder|house)\b/i.test(archive))return 'Named site';
  if(/\b(?:ems|ambulance|medical)\b/i.test(archive))return 'Service name';
  return 'Operating name';
}

function followUp(topic:Topic,site:StationSourceObservation,at:string){
  switch(topic){
    case 'Company and parent':
      return {ask:'Which company staffed '+at+'? Was it independent or part of a parent department?',
        request:'Company charter and a dated crew roster for the site'};
    case 'District and department':
      return {ask:'Which organization staffed '+at+'? Did the district operate the site or fund a separate department?',
        request:'District service agreement and a dated list of station assignments'};
    case 'Named site':
      return {ask:'Who staffed '+at+', and which department operates there today, if any?',
        request:'Dated station roster and any transfer or closure record'};
    case 'Service name':
      return {ask:'Who provided medical response at '+at+'? Which agency, if any, held transport authority?',
        request:site.emsLicense?.trim()?'Operating agreement and license history for '+site.emsLicense.trim():'Dated EMS operating agreement and any transport license'};
    case 'Operating name':
      return {ask:'Who staffed '+at+'? Was the archived name a former operating name or a separate organization?',
        request:'Dated operating roster and any name change or merger record'};
  }
}

/** Review-only candidates for one canonical account. The archive contact date
 * belongs to the original site. Neither that date nor a shared FDID proves an
 * operating assignment. No historical staff, vehicle or telephone data transfer. */
export function stationOperatorReview(provider:Account|undefined,records:readonly ResearchCandidate[]):StationOperatorLead[]{
  if(!provider||provider.ref.source!=='registry')return [];
  const {ref}=provider;
  const leads:StationOperatorLead[]=[];
  const seen=new Set<string>();
  for(const {dataset,row} of records){
    const o=row.stationObservation,target=row.candidates?.[0];
    if(dataset!=='historical-stations'||!o||row.stationReviewGap!=='operator'||row.routes?.length||
       row.stationIdentity||row.sourceState!==ref.state||stationReview(row)!=='sameId'||
       !target||target.state!==ref.state||target.route!==ref.source+'/'+ref.id)continue;
    const objectId=row.id.split('/')[1];
    if(!objectId||!/^\d+$/.test(objectId)||row.id!==ref.state+'/'+objectId||
       o.sourceUrl!==stationHistorySource+'/'+objectId||seen.has(row.id))continue;
    seen.add(row.id);
    const name=o.name.trim(),fdid=o.reportedFdid.trim();
    const address=[o.street,o.city,o.state,o.zip].filter(Boolean).join(', ');
    const ms=o.contactDateAsReported;
    const contactDate=ms!=null&&ms>0&&Number.isFinite(new Date(ms).getTime())?
      new Date(ms).toISOString().slice(0,10):undefined;
    const date=o.archiveCollectionDate;
    const topic=operatorTopic(name,provider.name);
    const archiveService=[['EMS flag',o.emsFlag],['Level',o.serviceLevel],['License',o.emsLicense],['Specialty',o.specialty]]
      .flatMap(([key,value])=>value?.trim()?[key+' '+value.trim()]:[]).join(' · ')||undefined;
    const at=address+(contactDate?' on '+contactDate:' when the station was listed');
    const reason='Unconfirmed operator · '+name+' · '+address+' · '+
      (contactDate?'Archive contact '+contactDate:'Contact date unreported')+
      '. The archive and '+provider.name+' share FDID '+ref.state+' '+fdid+'. The operating relationship is unresolved.';
    leads.push({scope:'unresolved',id:row.id,fdid,topic,name,address,date,contactDate,archiveService,
      source:{label:'Archived station '+row.id,date,url:o.sourceUrl},
      title:'Verify the station operator',role:'Operations chief or records officer',
      reason,...followUp(topic,o,at)});
  }
  return leads;
}
