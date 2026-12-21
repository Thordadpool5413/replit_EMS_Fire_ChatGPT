/**
 * State and territorial EMS source routes.
 *
 * A directory route is not a state license dataset. Florida, Massachusetts and Ohio have staged
 * state rosters; Texas and Westchester have separate regional/state source catalogs.
 */
export type EmsJurisdictionCoverageStatus =
  | "official-agency-roster"
  | "official-license-reference"
  | "state-office-directory";

export interface EmsJurisdictionSourceCoverage {
  code: string;
  name: string;
  level: "state" | "district" | "territory";
  coverageStatus: EmsJurisdictionCoverageStatus;
  sourceName: string;
  sourceUrl: string;
  directoryUrl: string;
  sourceScope: string;
  matchKeys: string[];
  periodAndFreshness: string;
  appConnection: string;
  limitations: string;
  supplementalSources?: {
    name: string;
    url: string;
    scope: string;
    freshness: string;
    appConnection: string;
    limitations: string;
  }[];
}

const EMS_GOV_STATE_SYSTEMS =
  "https://www.ems.gov/issues/state-ems-systems/";
const NREMT_STATE_OFFICE_MAP =
  "https://www.nremt.org/resources/state-ems-offices";
const FLORIDA_EMS_PROGRAM =
  "https://www.floridahealth.gov/licensing-regulations/emergency-medical-services-system/ems-service-provider/";
const FLORIDA_MQA_LICENSE_SEARCH =
  "https://mqa-internet.doh.state.fl.us/MQASearchServices/healthcareproviders";

const STATE_JURISDICTIONS: Array<[string, string]> = [
  ["AL", "Alabama"],
  ["AK", "Alaska"],
  ["AZ", "Arizona"],
  ["AR", "Arkansas"],
  ["CA", "California"],
  ["CO", "Colorado"],
  ["CT", "Connecticut"],
  ["DE", "Delaware"],
  ["FL", "Florida"],
  ["GA", "Georgia"],
  ["HI", "Hawaii"],
  ["ID", "Idaho"],
  ["IL", "Illinois"],
  ["IN", "Indiana"],
  ["IA", "Iowa"],
  ["KS", "Kansas"],
  ["KY", "Kentucky"],
  ["LA", "Louisiana"],
  ["ME", "Maine"],
  ["MD", "Maryland"],
  ["MA", "Massachusetts"],
  ["MI", "Michigan"],
  ["MN", "Minnesota"],
  ["MS", "Mississippi"],
  ["MO", "Missouri"],
  ["MT", "Montana"],
  ["NE", "Nebraska"],
  ["NV", "Nevada"],
  ["NH", "New Hampshire"],
  ["NJ", "New Jersey"],
  ["NM", "New Mexico"],
  ["NY", "New York"],
  ["NC", "North Carolina"],
  ["ND", "North Dakota"],
  ["OH", "Ohio"],
  ["OK", "Oklahoma"],
  ["OR", "Oregon"],
  ["PA", "Pennsylvania"],
  ["RI", "Rhode Island"],
  ["SC", "South Carolina"],
  ["SD", "South Dakota"],
  ["TN", "Tennessee"],
  ["TX", "Texas"],
  ["UT", "Utah"],
  ["VT", "Vermont"],
  ["VA", "Virginia"],
  ["WA", "Washington"],
  ["WV", "West Virginia"],
  ["WI", "Wisconsin"],
  ["WY", "Wyoming"],
  ["DC", "District of Columbia"],
];

const TERRITORY_JURISDICTIONS: Array<[string, string]> = [
  ["AS", "American Samoa"],
  ["GU", "Guam"],
  ["MP", "Northern Mariana Islands"],
  ["PR", "Puerto Rico"],
  ["VI", "U.S. Virgin Islands"],
];

const retainedRosterStates = new Set(["KY","MT","ME","CT","ND","VT","IN"]);
function retainedScope(code:string) {
  if (retainedRosterStates.has(code)) return "View dated agency records in the state service section. Only matched records contribute to provider designations. A listing is not a county service boundary.";
  if (code==="WA"||code==="OR") return "The state service section lists ambulance rate schedules. A billing code is not a county assignment or an operating designation.";
  return undefined;
}

function directoryRoute(
  code: string,
  name: string,
  level: EmsJurisdictionSourceCoverage["level"],
): EmsJurisdictionSourceCoverage {
  return {
    code,
    name,
    level,
    coverageStatus: "state-office-directory",
    sourceName: "National Registry of EMTs State EMS Agency Map",
    sourceUrl: NREMT_STATE_OFFICE_MAP,
    directoryUrl: EMS_GOV_STATE_SYSTEMS,
    sourceScope: "Contact/discovery route to the jurisdiction's lead EMS office.",
    matchKeys: ["Jurisdiction name/code; confirm agency-issued license ID directly"],
    periodAndFreshness:
      "Directory page has no per-jurisdiction source date in this app; check the linked office.",
    appConnection:
      retainedScope(code) ?? "Manual reference link only; no state license feed or provider records are connected.",
    limitations:
      "An office listing is not an agency roster, license status, active-service-area record, or apparatus inventory.",
  };
}

export const EMS_JURISDICTION_SOURCE_COVERAGE: EmsJurisdictionSourceCoverage[] =
  [
    ...STATE_JURISDICTIONS.map(([code, name]) =>
      code === "FL"
        ? {
            code,
            name,
            level: "state" as const,
            coverageStatus: "official-agency-roster" as const,
            sourceName: "Florida DOH EMS Service Provider Licensing",
            sourceUrl: FLORIDA_MQA_LICENSE_SEARCH,
            directoryUrl: FLORIDA_EMS_PROGRAM,
            sourceScope:
              "Official Florida EMS provider license search; the program page links its provider roster and reports provider categories.",
            matchKeys: [
              "Florida EMS license number",
              "Provider name and license type",
              "Address of record and listed secondary locations",
            ],
            periodAndFreshness:
              "Bundled report processed 2026-11-24; live lookup may be newer. Verify individual license status.",
            appConnection:
              "347 license listings in the bundled Florida report, including 332 Florida headquarters. Browse and review before creating or linking accounts; manual live MQA lookup remains available.",
            limitations:
              "Report snapshots can be stale or served in different versions. Address county is not a service boundary. License dates do not establish contract dates, apparatus, or active operations. Out-of-state headquarters are browse-only.",
          }
        : code === "TX" ? {
          code,name,level:"state" as const,coverageStatus:"official-license-reference" as const,
          sourceName:"Texas Department of State Health Services EMS provider rosters",
          sourceUrl:"https://www.dshs.texas.gov/sites/default/files/CP-EMSTraumaSystems/compliance/docs/emsproviderroster.xlsx",
          directoryUrl:"https://www.dshs.texas.gov/dshs-ems-trauma-systems/open-records-requests",
          sourceScope:"Monthly organization-level EMS provider agency roster.",
          matchKeys:["Texas-issued provider license identifier","Organization name and reported address"],
          periodAndFreshness:"Verify the downloaded edition and individual status with DSHS.",
            appConnection:"A searchable directory currently exposes 765 named entries from the 1,386-row provider and first-responder source package. The source-reported address and geography remain separate; the roster does not generate saved agency accounts.",
          limitations:"Reported address is not necessarily a physical station; no inferred service level, FDID, NPI or equipment."
        } : code === "VA" ? {
          code,name,level:"state" as const,coverageStatus:"official-license-reference" as const,
          sourceName:"Virginia Office of EMS agency lookup",
          sourceUrl:"https://vdhems.vdh.virginia.gov/emsapps/f?p=200%3A2",
          directoryUrl:"https://www.vdh.virginia.gov/emergency-medical-services/",
          sourceScope:"Virginia Office of EMS public agency search.",
          matchKeys:["Agency name","Virginia agency/license identifier when published"],
          periodAndFreshness:"Check the state record and its current status directly.",
          appConnection:"Official manual lookup; no automatic statewide license ingestion.",
          limitations:"Source presence does not verify service area, purchasing, equipment or active license without checking the actual agency record."
        } : code === "OH" ? {
          code,name,level:"state" as const,coverageStatus:"official-agency-roster" as const,
          sourceName:"Ohio Division of EMS agency list",
          sourceUrl:"https://ems.ohio.gov/ems-trauma-data/data-center-resources/ohio-ems-agency-list",
          directoryUrl:"https://ems.ohio.gov/ems-trauma-data/data-center-resources/ohio-ems-agency-list",
          sourceScope:"State agency codes, names, headquarters cities and EMS service levels.",
          matchKeys:["Ohio agency code","Agency name","Headquarters city"],
          periodAndFreshness:"Bundled source update 2026-05-05; retrieved 2026-11-24.",
          appConnection:"1,520 state source listings staged in the searchable Ohio roster; explicit account creation for reported EMS service levels.",
          limitations:"Agency codes are not license numbers, FDIDs or NPIs. Listings are not current licensure or service-area proof."
        } : code === "NY" ? {
          ...directoryRoute(code,name,"state"),
          supplementalSources:[{
            name:"Westchester Regional EMS Council agency directory",
            url:"https://wremsco.org/WREMSCOAgencies/",
            scope:"Regional source catalog with 88 reported rows; it is not a statewide EMS roster.",
            freshness:"The source does not publish a record date; the review catalog was retrieved 2026-11-26.",
            appConnection:"39 named regional listings are searchable. Potential NPPES/USFA links remain source references; saved agency profiles are created only through user action.",
            limitations:"Regional listings do not establish statewide coverage, current licensure, service areas, locations, equipment or operations.",
          }],
        } : code === "MA" ? {
          code,name,level:"state" as const,coverageStatus:"official-agency-roster" as const,
          sourceName:"Massachusetts DPH Office of Emergency Medical Services ambulance service licenses",
          sourceUrl:"https://www.mass.gov/info-details/find-an-ambulance-service-in-massachusetts",
          directoryUrl:"https://checkahealthlicense.mass.gov/",
          sourceScope:"Current Ambulance Service License records with a Massachusetts-reported organization address.",
          matchKeys:["Massachusetts ambulance license number","Organization name and reported city","License status and service level"],
          periodAndFreshness:"Bundled public export generated 2026-11-28; Census street-address matches use Public_AR_Current/Current_Current checked 2026-11-29. The state page defines Current status as operational regardless of the displayed expiration date.",
          appConnection:"305 current Massachusetts-address license listings are included in the statewide directory; 295 use Census ZIP-area or unique locality placement and 9 more use unique U.S. Census street-address matches. AMB-3289 (Lahey Hospital Ambulance) stays statewide because the geocoder did not uniquely match its reported street address. Street-address matches are shown in registry details; some geocoded ZIPs differ from the license export, which remains unchanged.",
          limitations:"A license address is not a station coordinate or county service boundary, and it never creates a station pin. Equipment, clinical outcomes, grants and supplier contracts require separate provider-level sources."
        } : code === "PA" ? {
          code,name,level:"state" as const,coverageStatus:"official-license-reference" as const,
          sourceName:"Pennsylvania EMS agency public search",
          sourceUrl:"https://ems.health.pa.gov/registry/Search/AgencyPublicSearch.aspx",
          directoryUrl:"https://ems.health.pa.gov/registry/Search/AgencyPublicSearch.aspx",
          sourceScope:"Official state provider lookup or ambulance service listing.",
          matchKeys:["Agency name","State-issued identifier where published"],
          periodAndFreshness:"Check the source directly for the current record and reporting date.",
          appConnection:"Official manual reference only; no automated roster or license ingestion.",
          limitations:"A listing does not establish purchasing, fleet, service boundaries or current operating status."
        } : directoryRoute(code, name, code === "DC" ? "district" : "state"),
    ),
    ...TERRITORY_JURISDICTIONS.map(([code, name]) =>
      directoryRoute(code, name, "territory"),
    ),
  ];

export function getEmsJurisdictionSourceCoverage(
  code: string,
): EmsJurisdictionSourceCoverage | undefined {
  return EMS_JURISDICTION_SOURCE_COVERAGE.find(
    (entry) => entry.code === code.trim().toUpperCase(),
  );
}

export type RosterConnectionKind = "connected" | "partial" | "manual" | "not-connected";

export interface RosterConnection {
  kind: RosterConnectionKind;
  label: string;
  detail: string;
  sourceLinkLabel: string;
  directoryLinkLabel: string;
}

/** What this app has connected. A missing roster is not a license determination and not a county. */
export function rosterConnection(entry: EmsJurisdictionSourceCoverage): RosterConnection {
  const detail=retainedScope(entry.code);
  if(detail)return {
    kind:"partial", label:retainedRosterStates.has(entry.code)?"Retained roster":"Rates only",
    detail,sourceLinkLabel:"Open state office directory",directoryLinkLabel:"State EMS program",
  };
  if (entry.coverageStatus === "official-agency-roster") {
    if (entry.code === "OH") return {
      kind: "connected",
      label: "Roster connected",
      detail: "Ohio agency list: code, name, headquarters city, and reported service level. An agency code is not a license number. A city is not a county.",
      sourceLinkLabel: "Open Ohio agency list",
      directoryLinkLabel: "Ohio EMS agency list",
    };
    if (entry.code === "FL") return {
      kind: "connected",
      label: "Roster connected",
      detail: "Florida EMS provider license list. A license address is not a county or a service area.",
      sourceLinkLabel: "Open Florida license search",
      directoryLinkLabel: "Florida EMS program",
    };
    if (entry.code === "MA") return {
      kind: "connected",
      label: "Roster connected",
      detail: "Massachusetts current ambulance-service license list. A license address is not a county or a service area.",
      sourceLinkLabel: "Open Massachusetts license list",
      directoryLinkLabel: "Massachusetts license check",
    };
    return {
      kind: "connected",
      label: "Roster connected",
      detail: "A state roster is already in this app. It is not a county assignment.",
      sourceLinkLabel: "Open state roster",
      directoryLinkLabel: "State EMS program",
    };
  }
  if (entry.coverageStatus === "official-license-reference") {
    if (/manual|no automatic|no automated/i.test(entry.appConnection)) return {
      kind: "manual",
      label: "Manual lookup only",
      detail: "No roster is ingested. Use the state site. A missing record in this app is not a license determination and not a county.",
      sourceLinkLabel: "Open manual lookup",
      directoryLinkLabel: "State EMS office",
    };
    return {
      kind: "partial",
      label: "Partial roster",
      detail: entry.appConnection + " A row that is not in the searchable set is not connected. This is not a license determination and not a county.",
      sourceLinkLabel: "Open source roster",
      directoryLinkLabel: "State records office",
    };
  }
  return {
    kind: "not-connected",
    label: "Roster not connected",
    detail: "Office link only. No state license feed or provider roster is in this app. That is not a license determination and not a county.",
    sourceLinkLabel: "Open state office map",
    directoryLinkLabel: "EMS.gov state systems",
  };
}

export const EMS_JURISDICTION_SOURCE_URLS = {
  emsGovStateSystems: EMS_GOV_STATE_SYSTEMS,
  nremtStateOfficeMap: NREMT_STATE_OFFICE_MAP,
  floridaEmsProgram: FLORIDA_EMS_PROGRAM,
  floridaMqaLicenseSearch: FLORIDA_MQA_LICENSE_SEARCH,
};
