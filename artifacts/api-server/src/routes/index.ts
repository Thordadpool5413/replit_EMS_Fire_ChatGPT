import {requireAgencyWorkspace} from "../middlewares/agencyWorkspaceAccess";
import { publicVisits } from './publicVisitChecks';
import coachRouter from './discovery-coach';
import { Router, type IRouter } from "express";
import discoveryRouter from './public-intelligence-discovery';
import fireRegistryRouter from "./fire-registry";
import emsRegistryRouter from "./ems-registry";
import territoryRouter from "./territory";
import nriCountyContextRouter from "./nri-county-context";
import agencyRecordsRouter from "./agency-records";
import facilityNotesRouter from "./facility-notes";
import facilityEquipmentRouter from "./facility-equipment";
import providerSourceRouter from "./provider-sources";
import authorityRouter from "./agency-authority";
import sharedEvidenceRouter from "./shared-evidence";

import authRouter from "./auth";
import brandingRouter from './branding';

const router: IRouter = Router();

router.use(brandingRouter);
router.use('/public-visit-checks', publicVisits());
router.use(coachRouter);
router.use(discoveryRouter);
router.use(fireRegistryRouter);
router.use(emsRegistryRouter);
router.use(territoryRouter);
router.use(nriCountyContextRouter);
router.use(facilityNotesRouter);
router.use(facilityEquipmentRouter);
router.use(authorityRouter);
router.use(providerSourceRouter);
// Retired endpoint. Older clients must never read or write deal records.
router.all('/agencies/:agencyId/working-pipeline', requireAgencyWorkspace, (_req, res) => {
  res.set('Cache-Control', 'no-store').status(410).json({error: {message: 'This feature has been retired.'}});
});
router.use(agencyRecordsRouter);
router.use(sharedEvidenceRouter);
router.use(authRouter);

export default router;
