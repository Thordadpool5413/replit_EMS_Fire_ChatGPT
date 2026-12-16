// Test-only guard; deliberately keep the exact permitted host, port, user and
// database contract. The password must have been generated for this CI job.
// Do not include supplied environment values in errors, assertion diffs or logs.
export function assertEvidenceCiDatabase(env=process.env){
  if(env.GITHUB_ACTIONS!=='true'||env.ATLAS_EVIDENCE_CI!=='1')
    throw Error('Restricted to the disposable GitHub evidence CI job.');
  const password=env.ATLAS_EVIDENCE_CI_PASSWORD;
  if(typeof password!=='string'||!/^[0-9a-f]{64}$/.test(password))
    throw Error('Missing or malformed disposable CI password.');
  const expected='postgresql://atlas_ci:'+password+'@127.0.0.1:5432/atlas_ci';
  if(env.DATABASE_URL!==expected)
    throw Error('Unexpected disposable CI database target.');
}
