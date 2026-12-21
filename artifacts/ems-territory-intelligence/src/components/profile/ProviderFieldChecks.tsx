import React from 'react';
import type {ProviderRef,SourceContext} from '../../services/providerSourceContextCore';
import {checksFor,fieldCheckText,type FieldCheck} from '../../services/providerVerification';

export function FieldCheckList({items,add}:{items:FieldCheck[];add?:(text:string)=>void}){
 if(!items.length)return null;
 return <details className="min-w-0 break-words rounded border p-3" data-testid="provider-field-checks">
  <summary className="cursor-pointer font-semibold">Questions for the territory manager ({items.length})</summary>
  <p className="text-xs my-2">Verify each item before using it in an account plan. Questions do not change published records.</p>
  <ul className="divide-y">{items.map(item=><li key={item.id} data-check={item.id} className="py-2 space-y-1">
   <strong>{item.label}</strong><p>{item.question}</p><p className="text-xs">{item.request}</p>
   {add&&<button className="workspace-button min-h-11" type="button" onClick={()=>add(fieldCheckText(item))}>Add {item.label.toLowerCase()} question to TPS</button>}
  </li>)}</ul>
 </details>;
}
export function ProviderFieldChecks({context,record,add}:{context?:SourceContext;record?:ProviderRef;add?:(text:string)=>void}){
 return <FieldCheckList items={checksFor(context,record)} add={add}/>;
}
