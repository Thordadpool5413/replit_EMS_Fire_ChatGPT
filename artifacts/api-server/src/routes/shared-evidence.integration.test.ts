import assert from "node:assert/strict";
import test from "node:test";
import { once } from "node:events";
import express from "express";

// Refuse to run against any database other than the disposable CI service.
const expected = "postgresql://atlas_ci:atlas_ci_local_only@127.0.0.1:5432/atlas_ci";
test("Replit evidence API enforces membership, independent review, and immutable records", async () => {
  assert.equal(process.env.ATLAS_EVIDENCE_CI, "1");
  assert.equal(process.env.DATABASE_URL, expected);
  const { db, pool, sessionsTable, workspaceMembershipsTable, sharedEvidenceRecordsTable } = await import("@workspace/db");
  const { authMiddleware } = await import("../middlewares/authMiddleware");
  const { default: router } = await import("./shared-evidence");
  const app = express();
  app.use(express.json());
  app.use(authMiddleware);
  app.use(router);
  const server = app.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const address = server.address();
    assert(address && typeof address !== "string");
    const base = `http://127.0.0.1:${address.port}`;
    const workspaceId = "ci-workspace";
    const agencyKey = "FDID:FL:12345";
    const enteredAt = new Date().toISOString();
    for (const uid of ["viewer", "editor", "reviewer", "outsider", "author-reviewer"]) {
      await db.insert(sessionsTable).values({
        sid: "ci-" + uid,
        sess: { user: { id: uid }, access_token: "local-test-only" },
        expire: new Date(Date.now() + 60000),
      });
    }
    for (const [userId, role] of [["viewer", "viewer"], ["editor", "editor"], ["reviewer", "reviewer"], ["author-reviewer", "reviewer"]]) {
      await db.insert(workspaceMembershipsTable).values({ workspaceId, userId, role });
    }
    const evidence = {
      factId: "fact_1", agencyKey, agencyName: "CI fixture only", stateCode: "FL",
      kind: "installed-monitor", value: "Documented model", sourceName: "Fixture source",
      sourceRecordId: "fixture-1", sourceUrl: "https://example.gov/records/1",
      documentDate: enteredAt.slice(0, 10), dueDate: "", enteredAt,
    };
    async function request(path: string, user?: string, body?: unknown, headers?: Record<string,string>) {
      const response = await fetch(base + path, {
        method: body === undefined ? "GET" : "POST",
        headers: { "Content-Type": "application/json", ...(user ? { Authorization: "Bearer ci-" + user } : {}), ...headers },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      assert.match(response.headers.get("cache-control") ?? "", /private, no-store/);
      return { status: response.status, body: await response.json() };
    }
    const root = `/evidence/workspaces/${workspaceId}`;
    const agencyPath = root + "/agencies/" + encodeURIComponent(agencyKey);
    const publish = { workspaceId, evidence };
    const decision = { workspaceId, agencyKey, draft: { action: "approved", reason: "source-checked", replacementId: "" } };
    const decisions = agencyPath + "/facts/fact_1/decisions";
    assert.equal((await request(root + "/role")).status, 401);
    assert.equal((await request(root + "/role", "outsider")).status, 403);
    assert.equal((await request("/evidence/workspaces/another-workspace/role", "editor")).status, 403);
    assert.equal((await request(root + "/role", "viewer")).body.role, "viewer");
    assert.equal((await request(root + "/role", "viewer", undefined, { Origin: "https://other.example", "Sec-Fetch-Site": "cross-site" })).status, 403);
    assert.equal((await request("/evidence", "editor", publish, { Origin: "https://other.example", "X-Forwarded-Host": "other.example" })).status, 403);
    assert.equal((await request(root + "/role", "viewer", undefined, { Origin: base, "Sec-Fetch-Site": "same-origin" })).status, 200);
    assert.equal((await request("/evidence", undefined, publish)).status, 401);
    assert.equal((await request("/evidence", "viewer", publish)).status, 403);
    assert.equal((await request("/evidence", "reviewer", publish)).status, 403);
    assert.equal((await request("/evidence", "editor", { workspaceId, evidence: { ...evidence, sourceUrl: "http://example.gov/record" } })).status, 400);
    assert.equal((await request("/evidence", "editor", publish)).body.result, "created");
    assert.equal((await request("/evidence", "editor", publish)).body.result, "exists");
    assert.equal((await request("/evidence", "editor", { workspaceId, evidence: { ...evidence, value: "Different model" } })).status, 409);
    assert.equal((await request(agencyPath, "outsider")).status, 403);
    const list = await request(agencyPath, "viewer");
    assert.equal(list.status, 200);
    assert.equal(list.body.records[0].authorUid, "editor");
    assert.equal(list.body.records[0].evidence.value, evidence.value);
    assert.equal((await request(decisions, "editor", decision)).status, 403);
    assert.equal((await request(decisions, "viewer", decision)).status, 403);
    // A migrated author with a reviewer role must still not approve their own fact.
    for (const [factId, authorUid, authorIdentityMapped] of [["self_fact", "author-reviewer", true], ["unmapped_fact", "legacy-author", false]] as const) {
      await db.insert(sharedEvidenceRecordsTable).values({
        workspaceId, agencyKey, factId, payload: { ...evidence, factId }, authorUid, authorIdentityMapped,
      });
      const actor = authorIdentityMapped ? "author-reviewer" : "reviewer";
      assert.equal((await request(agencyPath + "/facts/" + factId + "/decisions", actor, decision)).status, 409);
    }
    const reviewed = await request(decisions, "reviewer", decision);
    assert.equal(reviewed.status, 200);
    assert.equal(reviewed.body.result, "created");
    const history = await request(decisions, "viewer");
    assert.equal(history.body.status, "approved");
    assert.equal(history.body.decisions[0].reviewerUid, "reviewer");
    assert.equal((await request(decisions, "author-reviewer", decision)).status, 409);

    // All requests hit the real Express route and disposable CI database.
    // A fully withheld page still has a cursor and cannot hide later evidence.
    const pagedKey = "FDID:FL:98765";
    const pagedPath = root + "/agencies/" + encodeURIComponent(pagedKey);
    const pagedRows = Array.from({length: 51}, (_,i) => {
      const factId = "page_" + String(i).padStart(3,"0");
      return {workspaceId,agencyKey:pagedKey,factId,authorUid:"editor",authorIdentityMapped:true,
        payload:{...evidence,agencyKey:pagedKey,factId: i<50?"wrong_"+factId:factId}};
    });
    await db.insert(sharedEvidenceRecordsTable).values(pagedRows);
    const first = await request(pagedPath,"viewer");
    assert.equal(first.status,200);
    assert.deepEqual(first.body.records,[]);
    assert.equal(first.body.withheld,50);
    assert.equal(first.body.next,"page_049");
    const last = await request(pagedPath,"viewer",undefined,{"X-After":first.body.next});
    assert.equal(last.status,200);
    assert.equal(last.body.withheld,0);
    assert.equal(last.body.next,null);
    assert.deepEqual(last.body.records.map((r:{evidence:{factId:string}})=>r.evidence.factId),["page_050"]);
    assert.equal((await request(pagedPath,"viewer",undefined,{"X-After":"not a cursor"})).status,400);
    // Exercise the frontend client over HTTP, not a fabricated response.
    const {listSharedEvidence,evidenceRole,loadEvidenceDecisions} = await import("../../../ems-territory-intelligence/src/services/sharedEvidenceReplit");
    const session={workspace:workspaceId};
    const viewer={id:"viewer",email:null,firstName:null,lastName:null,profileImageUrl:null};
    const originalFetch=globalThis.fetch;
    globalThis.fetch=async(input,init)=>{
      assert.equal(typeof input,"string");
      assert.ok(String(input).startsWith("/api/evidence/"));
      const headers=new Headers(init?.headers);
      headers.set("Authorization","Bearer ci-viewer");
      headers.set("Origin",base);
      headers.set("Sec-Fetch-Site","same-origin");
      return originalFetch(base+String(input).slice(4),{...init,headers});
    };
    try{
      assert.equal(await evidenceRole(session,viewer),"viewer");
      const clientFirst=await listSharedEvidence(session,viewer,pagedKey);
      assert.equal(clientFirst.withheld,50);assert.equal(clientFirst.next,"page_049");
      const clientLast=await listSharedEvidence(session,viewer,pagedKey,clientFirst.next);
      assert.equal(clientLast.records.length,1);
      assert.equal(clientLast.records[0].evidence.factId,"page_050");
      assert.equal(clientLast.records[0].evidence.value,evidence.value);
      const reviewedPage=await listSharedEvidence(session,viewer,agencyKey);
      const record=reviewedPage.records.find(r=>r.evidence.factId==="fact_1")!;
      assert.ok(record);
      assert.equal((await loadEvidenceDecisions(session,viewer,record)).status,"approved");
    }finally{globalThis.fetch=originalFetch;}
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await pool.end();
  }
});
