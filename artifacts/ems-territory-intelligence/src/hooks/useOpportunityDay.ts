import {useEffect,useState} from 'react';
const utcDay=()=>new Date().toISOString().slice(0,10);
/** Expire current notice status across an open tab at UTC midnight or on return. */
export function useOpportunityDay(){
 const [day,setDay]=useState(utcDay);
 useEffect(()=>{const refresh=()=>setDay(utcDay());const timer=window.setInterval(refresh,30000);window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);return ()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh);};},[]);
 return day;
}
