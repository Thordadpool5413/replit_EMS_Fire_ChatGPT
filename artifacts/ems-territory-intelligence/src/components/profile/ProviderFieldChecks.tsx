import React from 'react';
import type {ProviderRef,SourceContext} from '../../services/providerSourceContextCore';
import {checksFor,fieldCheckText,type FieldCheck,type DirectoryChecks} from '../../services/providerVerification';

export function ReviewBasis({review}:{review:DirectoryChecks['review']}){
 if(!review)return null;
 return <details data-testid="service-review-basis" className="min-w-0 break-words rounded border p-3">
  <summary className="cursor-pointer font-semibold">Service evidence · {review.label} ({review.basis.length})</summary>
  {review.followUp&&<div className="py-2 space-y-1" data-testid="service-conversation" data-follow-up={review.followUp.key}>
   <strong>{review.followUp.title}</strong>
   <p>{review.followUp.question}</p>
   <p className="text-sm">{review.followUp.planning}</p>
  </div>}
  {review.basis.length?<><ul className="divide-y">{review.basis.map((text,i)=><li className="py-2 text-sm" key={i}>{text}</li>)}</ul>
   <p className="text-xs">Service units describe billing activity. They cannot be used as call counts. These records can describe different roles and dates. Billing, incident activity and registry categories do not establish current clinical authority or which organization transported patients.</p></>:
   <p>No additional billing, registry or incident clues in this comparison. Confirm the operating organization and its service agreement.</p>}
 </details>;
}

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
 const items=checksFor(context,record);
 return <>{items.length>0&&<ReviewBasis review={context?.directoryChecks?.review}/>}<FieldCheckList items={items} add={add}/></>;
}
