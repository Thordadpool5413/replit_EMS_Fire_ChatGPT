import type {RetainedEquipmentReferences,ProviderEquipmentReferenceEntry} from './equipmentSourceRecovery';
import type {PaSourceObservation} from './femaPublicAssistance';
import type {OtherFundingObservation,StateEmsSourceObservation} from './retainedFundingSource';
import type {ClinicalFactObservation} from './clinicalGeographyEvidence';
import type {OperationalObservation} from './retainedOperationalEvidence';
import type {ArchivedContactObservation} from './departmentBrief';
import type {OfficialEligibilityObservation} from './officialEligibilityEvidence';
import type {OrganizationBillingReference} from './retainedOrganizationBilling';
import type {PhysicianSourceRow} from './providerPhysicianRelationships';
import type {AfgSourceObservation} from './openFemaAfgAwards';
import type {PracticeSourceObservation} from './nppesMonthlySecondary';
import type {WaRateObservation} from './waAmbulanceRates';
import type {StationSourceIdentity,StationSourceObservation} from './stationHistory';

export const statuses=['linked','geography_unresolved','identity_unresolved','ambiguous','identity_conflict','duplicate','excluded','review_required'] as const;
export type Status=typeof statuses[number];
export type Route={state:string;route:string};
export type LedgerRecord={id:string;status:Status;reason:string;sourceState?:string;routes?:Route[];candidates?:Route[];sourceCounty?:string;sourceCounties?:string[];sourceCountyReported?:string;sourceCountyBasis?:string;equipmentReferences?:RetainedEquipmentReferences;equipmentNarratives?:ProviderEquipmentReferenceEntry[];fundingObservation?:AfgSourceObservation;paObservation?:PaSourceObservation;physicianObservation?:PhysicianSourceRow;billingReference?:OrganizationBillingReference;eligibilityObservation?:OfficialEligibilityObservation;contactObservation?:ArchivedContactObservation;operationalObservation?:OperationalObservation;clinicalFact?:ClinicalFactObservation;otherFundingObservation?:OtherFundingObservation;stateEmsObservation?:StateEmsSourceObservation;stationReviewGap?:import('./stationHistory').StationReviewGap;stationObservation?:StationSourceObservation;stationIdentity?:StationSourceIdentity;practiceObservation?:PracticeSourceObservation;waRateObservation?:WaRateObservation;observations?:number;label?:string;counties?:string[];sourceScopeStates?:string[];verifiedRouteCounties?:string[]};
