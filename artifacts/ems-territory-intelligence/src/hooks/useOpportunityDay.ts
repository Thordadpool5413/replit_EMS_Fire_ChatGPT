import {useEffect,useState} from 'react';
const utcDay=(time:number)=>new Date(time).toISOString().slice(0,10);

/** Refresh procurement decisions at exact cutoffs and when the evidence day changes. */
export function useOpportunityClock(deadlines:readonly (string|undefined)[]=[]){
 const [lastCheck,setLastCheck]=useState(Date.now);
 const current=Date.now();
 let now=utcDay(current)===utcDay(lastCheck)?lastCheck:current;
 let nextDeadline=Infinity;
 for(const deadline of deadlines){
  const time=Date.parse(deadline??'');
  if(time>current&&time<nextDeadline)nextDeadline=time;
  if(time<=current&&time>now)now=time;
 }
 useEffect(()=>{
  const refresh=()=>{
   const checkedAt=Date.now();
   setLastCheck(prior=>utcDay(checkedAt)!==utcDay(prior)||(prior<nextDeadline&&checkedAt>=nextDeadline)?checkedAt:prior);
  };
  const interval=window.setInterval(refresh,30000);
  const cutoff=Number.isFinite(nextDeadline)?window.setTimeout(refresh,Math.min(2147483647,Math.max(0,nextDeadline-Date.now()))):undefined;
  window.addEventListener('focus',refresh);
  document.addEventListener('visibilitychange',refresh);
  return ()=>{
   window.clearInterval(interval);
   if(cutoff!==undefined)window.clearTimeout(cutoff);
   window.removeEventListener('focus',refresh);
   document.removeEventListener('visibilitychange',refresh);
  };
 },[nextDeadline]);
 return {day:utcDay(now),now};
}

export function useOpportunityDay(){
 return useOpportunityClock().day;
}
