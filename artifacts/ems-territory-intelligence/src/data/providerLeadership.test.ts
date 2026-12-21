import test from 'node:test';
import assert from 'node:assert/strict';
import retained from '../../../../research/leadership/municipal-leadership-2026-11-25.json' with { type: 'json' };
import { publicDepartmentLeadership } from './providerLeadership.ts';
import { providerContactCorroboration, providerContactReviewText } from '../services/professionalContacts.ts';

const keys=['FDID:FL:07212','FDID:FL:03072','FDID:TX:KA926','FDID:PA:51001','FDID:TX:DH807'];
test('all existing municipal directory records preserve exact native values and office scope',()=>{
 assert.deepEqual(publicDepartmentLeadership.map(row=>row.registryKey),keys);
 let named=0,offices=0,corroborations=0;
 for(const [i,row] of publicDepartmentLeadership.entries()){
  const original=retained.groups[i];
  assert.ok(row.contacts);
  const people=row.contacts.filter(c=>c.name);
  assert.equal(people.length,original.contacts.length);
  for(const [j,person] of people.entries()){
   const contact=original.contacts[j];
   assert.equal(person.name,contact.name);
   assert.equal(person.role,contact.title);
   assert.equal(person.phone,contact.professionalPhone||undefined);
   assert.equal(person.email,contact.professionalEmail||undefined);
   assert.equal(person.source.url,contact.sourceUrl);
   assert.equal(person.source.date,retained.reviewedOn);
   assert.equal(person.authority,contact.authority);
   assert.equal(person.endUserValidationRequired,contact.endUserValidationRequired);
   assert.equal(person.corroborationUrl,contact.corroborationUrl||undefined);
   assert.match(providerContactReviewText(person),/Purchasing authority not established/);
   assert.match(providerContactReviewText(person),/Confirm current role and contact details/);
   if(contact.corroborationUrl){
    assert.equal(providerContactCorroboration(person)?.url,contact.corroborationUrl);
    corroborations++;
   }else assert.equal(providerContactCorroboration(person),undefined);
   named++;
  }
  const office=row.contacts.filter(c=>!c.name);
  assert.equal(office.length,original.departmentPhone?1:0);
  if(office.length){
   assert.equal(office[0].phone,original.departmentPhone);
   assert.equal(office[0].source.url,original.departmentPhoneSource);
   assert.equal(office[0].authority,undefined);
   assert.equal(office[0].endUserValidationRequired,undefined);
   offices++;
  }
 }
 assert.deepEqual({named,offices,corroborations},{named:28,offices:4,corroborations:1});
});
test('corroboration helper never creates a link for an unsafe URL or a review status for an unqualified contact',()=>{
 const contact={role:'Department office',source:{label:'Directory',date:'2026-11-25',url:'https://example.org'}};
 assert.equal(providerContactReviewText(contact),'');
 assert.equal(providerContactCorroboration({...contact,corroborationUrl:'javascript:alert(1)'}),undefined);
 assert.equal(providerContactCorroboration({...contact,corroborationUrl:'https://user:secret@example.org'}),undefined);
});
