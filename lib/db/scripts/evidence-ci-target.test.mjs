import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {assertEvidenceCiDatabase} from './evidence-ci-target.mjs';
const password=randomBytes(32).toString('hex');
const url=credential=>'postgresql://atlas_ci:'+credential+'@127.0.0.1:5432/atlas_ci';
const fixture={GITHUB_ACTIONS:'true',ATLAS_EVIDENCE_CI:'1',ATLAS_EVIDENCE_CI_PASSWORD:password,DATABASE_URL:url(password)};
test('accepts only the exact job-scoped disposable CI target',()=>{
 assert.doesNotThrow(()=>assertEvidenceCiDatabase(fixture));
 for(const change of [
  {GITHUB_ACTIONS:undefined},{ATLAS_EVIDENCE_CI:undefined},{ATLAS_EVIDENCE_CI:'0'},
  {ATLAS_EVIDENCE_CI_PASSWORD:undefined},{ATLAS_EVIDENCE_CI_PASSWORD:'test'},
  {ATLAS_EVIDENCE_CI_PASSWORD:randomBytes(32).toString('hex')},
  {DATABASE_URL:undefined},{DATABASE_URL:url(randomBytes(32).toString('hex'))},
  {DATABASE_URL:fixture.DATABASE_URL.replace('127.0.0.1','localhost')},
  {DATABASE_URL:fixture.DATABASE_URL.replace('127.0.0.1','192.0.2.1')},
  {DATABASE_URL:fixture.DATABASE_URL.replace('5432','5433')},
  {DATABASE_URL:fixture.DATABASE_URL.replace('/atlas_ci','/other')},
  {DATABASE_URL:fixture.DATABASE_URL.replace('atlas_ci:','other:')},
  {DATABASE_URL:fixture.DATABASE_URL+'?host=other'},
  {DATABASE_URL:fixture.DATABASE_URL+'#other'},
 ])assert.throws(()=>assertEvidenceCiDatabase({...fixture,...change}),error=>error instanceof Error&&!error.message.includes(password));
});
