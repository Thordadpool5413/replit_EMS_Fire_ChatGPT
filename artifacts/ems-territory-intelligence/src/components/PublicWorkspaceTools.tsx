import {useMemo,useState} from 'react';
import {CMS_ENROLLMENT_DATABASE} from '../data/cmsEnrollmentData';
import {validateNpiCheckDigit} from '../services/npiVerificationService';
import {usePublicFieldwork} from '../hooks/usePublicFieldwork';
import {createPublicFieldworkRepository,getBrowserFieldworkStorage} from '../services/publicFieldwork';

export function PublicWorkspaceTools({backup,onDirectory}:{backup:boolean;onDirectory:()=>void}){
 const work=usePublicFieldwork(true);
 // Keep legacy examples separate from the provider directory and patient data.
 const reference=useMemo(()=>{
   if(backup)return;
   const entries=Object.entries(CMS_ENROLLMENT_DATABASE);
   const passed=entries.filter(([key,row])=>key===row.npi&&validateNpiCheckDigit(row.npi).isValid).length;
   return {total:entries.length,passed,failed:entries.length-passed};
 },[backup]);
 const [npi,change]=useState('');
 const result=npi?validateNpiCheckDigit(npi):undefined;
 const [message,show]=useState('');
 const download=()=>{
   try{
     const text=createPublicFieldworkRepository(getBrowserFieldworkStorage()).backup();
     if(!text)return show('No saved device fieldwork to export.');
     const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
     const link=document.createElement('a');link.href=url;link.download='ATLAS-fieldwork-'+new Date().toISOString().slice(0,10)+'.json';link.click();
     setTimeout(()=>URL.revokeObjectURL(url),1000);
   }catch{show('Could not read fieldwork from this browser.')}
 };
 const restore=async(file:File)=>{
   if(file.size>10*1024*1024)return show('File exceeds 10 MB. No changes made.');
   try{
     const saved=createPublicFieldworkRepository(getBrowserFieldworkStorage()).restore(await file.text());
     if(!saved.ok)return show(saved.error);
     window.dispatchEvent(new Event('atlas:public-fieldwork-changed'));
     show('Restore complete. '+saved.items.length+' providers on this device. Existing records were preserved.');
   }catch{show('Unable to read this file or save device fieldwork.')}
 };
 return <section className="pi-surface mx-auto max-w-2xl space-y-4 p-5 break-words">
  <h1 className="text-lg font-semibold">{backup?'Device fieldwork backup':'Data health & sync'}</h1>
  <p>{work.items.length} providers on this device · {work.items.reduce((n,i)=>n+i.notes.length,0)} notes · {work.items.reduce((n,i)=>n+i.followUps.length,0)} follow-ups</p>
  <p>Fieldwork stays in this browser. Save a copy before changing devices or clearing site data.</p>
  {work.error&&<p role="status">{work.error}</p>}
  {backup?<div className="space-y-4">
   <button type="button" className="workspace-button min-h-11" onClick={download} disabled={!work.items.length}>Download fieldwork</button>
   <p>Restore adds missing providers only. Existing provider notes and follow-ups stay unchanged. Keep downloaded copies private.</p>
   <label className="block">Restore from an ATLAS backup
    <input type="file" accept=".json,application/json" className="mt-2 block min-h-11 w-full min-w-0 text-sm" onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void restore(file)}}/>
   </label>
   <p role="status">{message}</p>
  </div>:<div className="space-y-2">
   <h2 className="font-semibold">NPI Check Digit</h2>
   {reference&&<div data-testid="reference-npi-check" className="rounded-lg border p-3 text-sm">
    <h3 className="font-semibold">Legacy enrollment examples</h3>
    <p>{reference.passed} of {reference.total} pass the identifier and check digit tests. {reference.failed} require correction.</p>
    <p>These examples are separate from saved providers. A valid number alone cannot confirm which agency operates a service.</p>
   </div>}
   <label className="block">10-digit provider number
    <input inputMode="numeric" autoComplete="off" className="block min-h-11 w-full rounded border bg-transparent px-3" value={npi} onChange={e=>change(e.target.value)} />
   </label>
   <p role="status">{result?.isValid?'Valid check digit. Verify the organization and service location separately.':result?.error??'This check runs on the device. It does not confirm licensure or operating authority.'}</p>
  </div>}
  <button type="button" className="workspace-button min-h-11" onClick={onDirectory}>Open provider directory</button>
 </section>;
}
