import { guestRetained } from "../lib/guestRetained";
import { mountIdentity } from "./retainedIdentity";
import { mountFieldReview } from "./fieldReview";
import { Router, type ErrorRequestHandler, type IRouter, type RequestHandler } from "express";
import { pool } from "@workspace/db";
import { requireAgencyWorkspace } from "../middlewares/agencyWorkspaceAccess";

const retained: IRouter = Router();
const states = new Set("AK AL AR AZ CA CO CT DC DE FL GA HI IA ID IL IN KS KY LA MA MD ME MI MN MO MS MT NC ND NE NH NJ NM NV NY OH OK OR PA RI SC SD TN TX UT VA VT WA WI WV WY".split(" "));
const slugPattern = /^(registry|neris|regional-ems|state-ems)\/[A-Za-z0-9][A-Za-z0-9:-]{0,95}$/;
const missing = { error: { code: "not_found", message: "No retained record available." } };
const unavailable = { error: { code: "unavailable", message: "Retained evidence is temporarily unavailable." } };

retained.use((_req, res, next) => {
  res.set("Cache-Control", "private, no-store").vary("Cookie").vary("Authorization").vary("Origin").vary("Sec-Fetch-Site");
  next();
});
retained.use(requireAgencyWorkspace);
mountFieldReview(retained,states,slugPattern);
mountIdentity(retained,states,slugPattern);

function edition(guest:boolean):RequestHandler {
 return async (req, res) => {
  if(guest)res.set('Cache-Control','no-store');
  const { state, slug } = req.params;
  if (typeof state !== "string" || !states.has(state) ||
      (slug !== undefined && (typeof slug !== "string" || !slugPattern.test(slug) ||
       (slug.startsWith("registry/usfa:") && !slug.startsWith("registry/usfa:" + state + ":"))))) {
    res.status(404).json(missing);
    return;
  }
  try {
    const { rows } = slug === undefined
      ? await pool.query("SELECT payload FROM atlas_private.maps WHERE state = $1 LIMIT 2", [state])
      : await pool.query("SELECT payload FROM atlas_private.profiles WHERE state = $1 AND slug = $2 LIMIT 2", [state, slug]);
    if (rows.length === 0) { res.status(404).json(missing); return; }
    const data = rows[0]?.payload;
    if (rows.length !== 1 || !data || typeof data !== "object" ||
        (data.state !== undefined && data.state !== state) ||
        (data.slug !== undefined && data.slug !== slug)) {
      res.status(503).json(unavailable);
      return;
    }
    if(guest){
      const result=guestRetained(data,state,slug);
      if(!result){res.status(503).json(unavailable);return}
      res.json(result);return;
    }
    res.json(data);
  } catch {
    res.status(503).json(unavailable);
  }
};
}
const read=edition(false);
export const readGuestEdition=edition(true);

retained.get("/:state", read);
retained.get("/:state/:slug", read);
retained.use((_req, res) => { res.status(404).json(missing); });
const fail: ErrorRequestHandler = (error, _req, res, _next) => {
  if (!res.headersSent) {
    if (error instanceof URIError) res.status(404).json(missing);
    else res.status(503).json(unavailable);
  }
};
retained.use(fail);

export default retained;
