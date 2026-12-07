Source: https://www.fema.gov/about/openfema/changelog
Title: OpenFEMA Changelog | FEMA.gov
Fetched: 2026-11-29T02:10:14.124Z

[Skip to main content](https://www.fema.gov/about/openfema/changelog#main-content)

![Dot gov](https://www.fema.gov/profiles/femad8_gov/themes/fema_uswds/assets/img/icon-dot-gov.svg)

**Official websites use .gov**

A **.gov** website belongs to an official government organization in the United States.


![Https](https://www.fema.gov/profiles/femad8_gov/themes/fema_uswds/assets/img/icon-https.svg)

**Secure .gov websites use HTTPS**

A **lock** (
LockA locked padlock
) or **https://** means you’ve safely connected to the .gov website. Share sensitive information only on official, secure websites.
.


# OpenFEMA Changelog

![world globe](https://www.fema.gov/profiles/femad8_gov/themes/fema_uswds/images/world-icon-black.png)

- [English](https://www.fema.gov/about/openfema/changelog)

All notable changes to OpenFEMA will be documented on this page. Each dataset or API release will indicate a release date, changes, and tags indicating the type of change. Upcoming, unreleased changes will always appear at the top. Details regarding the use of new API features can be found in the [OpenFEMA API documentation](https://www.fema.gov/about/openfema/api).

![alert - info](https://www.fema.gov/profiles/femad8_gov/themes/fema_uswds/images/arrow.svg)

Want to receive email notifications about OpenFEMA system outages, dataset deprecations, new datasets, and new API features? [Subscribe to GovDelivery for OpenFEMA!](https://public.govdelivery.com/accounts/USDHSFEMA/signup/31270)

If you have suggestions for features or additional datasets, please contact us at [openfema@fema.dhs.gov](mailto:openfema@fema.dhs.gov).

## Roadmap

- Individual Assistance Aggregate Data V1 \[New\]
- Public Assistance Projects Status V1 \[New\]

## Releases By Date

### 2026-11

Dataset End-of-Life - The following datasets have been deprecated since late August 2026 and have reached end-of-life. The endpoints have been removed.

- Hazard Mitigation Grant Program Disaster Summaries V2
- NFIP Community Layer Comprehensive V1
- NFIP Community Layer No Overlaps Split V1
- NFIP Community Layer No Overlaps Whole V1

### 2026-10

- Dataset Deprecations
  - The three NFIP Community Layer datasets (Comprehensive, No Overlaps Split, and No Overlaps Whole) have been deprecated. Current data is frozen as of December 2024. They will remain until November 9, 2026, at which time it will no longer be available. There will be no replacement endpoint.
- Dataset End-of-Life - The following datasets have been deprecated since July 2026 and have reached end-of-life. The endpoints will be removed on October 15, 2026.
  - FIMA NFIP Claims V2
  - FIMA NFIP Policies V2
  - Hazard Mitigation Assistance Mitigated Properties V4
  - Hazard Mitigation Assistance Projects V4
  - Hazard Mitigation Assistance Projects by NFIP CRS Communities V2
  - Hazard Mitigation Assistance Projects Financial Transactions V1

### 2026-08

- Datasets
  - Disaster Declarations Summaries V2 \[Update\] - Declaration Request Date has been added to the dataset.
  - Hazard Mitigation Grant Program Disaster Summaries V3 \[New Version\]
  - Hazard Mitigation Plan Statuses - The dataset refresh frequency has been increased from weekly to daily.
  - NFIP Community Status Book V1 \[Update\]
- Dataset Deprecations
  - An updated version of the Hazard Mitigation Grant Program Disaster Summaries dataset has been released. The prior version, V2, has been deprecated. It will remain until November 23, 2026, at which time it will no longer be available. Version 2 will not continue to be updated during the deprecation period. The data is frozen as of August 31, 2026.
- API Framework Release 9.13.0 - Changes to improve performance and release dataset updates.

### 2026-07

- Datasets
  - FIMA NFIP Claims V3 \[New Version\] - new fields added, some field names and datatypes have changed. Note the dataset endpoint name has changed - it no longer contains the acronym "FIMA".
  - FIMA NFIP Policies V3 \[New Version\] - new fields added, some field names and datatypes have changed. Note the dataset endpoint name has changed - it no longer contains the acronym "FIMA".
- Dataset Deprecations
  - Updated versions of the NFIP Claims and Polices datasets have been released. The prior versions, V2, have been deprecated. They will remain until October 15, 2026, at which time it will no longer be available. Version 2 will not continue to be updated during the deprecation period. The data is frozen as of June 1, 2026.
  - As part of a migration that combines data from multiple systems, the “Hazard Mitigation” queries have been deprecated. Data will be frozen as of 8/31/26. The deprecated endpoints will remain until October 15, 2026, at which time they will be removed. The data they contained now exists in the “HMA” queries. See their dataset pages for more information.
    - Hazard Mitigation Assistance Mitigated Properties V4
    - Hazard Mitigation Assistance Projects V4
    - Hazard Mitigation Assistance Projects by NFIP CRS Communities V2
    - Hazard Mitigation Assistance Projects Financial Transactions V1
- Dataset Update Frequency - the update frequency has been increased for several datasets:
  - Hazard Mitigation Assistance (HMA) datasets - from bi-monthly to daily
  - Housing Assistance Program Data - Owners - from weekly to daily
  - Housing Assistance Program Data - Renters - from weekly to daily
  - Individual Assistance Multiple Loss Flood Properties V1 - from monthly to daily
  - Individuals And Households Program Valid Registrations V2 - from weekly to daily
  - Registration Intake and Individuals Household Program (RI-IHP) - from weekly to daily
- API Framework Release 9.10.5 - Changes to improve performance improvements and release dataset updates.

### 2026-06

- Datasets
  - 2025 Annual NFIRS Public Data \[Yearly Update\]
  - Emergency Management Performance Grants \[Bi-Annual Refresh\]
  - 2025 NFIRS Public Data Request GeoPackage file \[New\]
  - Preparedness (Non-Disaster) / Assistance to Firefighter Grants \[Yearly Update\]

### 2026-01

- National Risk Index data released on OpenFEMA. The National Risk Index dataset helps illustrate the United States communities most at risk for 18 natural hazards. The December 2025 v1.20 data is now available through OpenFEMA as downloadable CSV, Geo-database, and Shapefiles from [this page](https://www.fema.gov/about/openfema/data-sets/national-risk-index-data).
- National Fire Incident Reporting System (NFIRS) Database Reconstitution Scripts released on the [FEMA public GitHub repository](https://github.com/FEMA/nfirs-database-import "(opens in a new window)").

- Datasets
  - NFIP Multiple Loss Properties V1 \[Yearly Update\]

### 2025-10

- Datasets
  - Training Course Catalog \[New\]
  - Training Course Schedule \[New\]
- Dataset End-of-Life - Public Assistance Funded Projects Details V1, deprecated since July 2025, has reached end-of-life and has been removed. A newer version exists.
- API Framework Release 9.9.4 - While most of the changes were related to performance improvements and dataset releases, one notable change is that the $metadata parameter, used to suppress the metadata object, no longer accepts values of "on" or "off". The values accepted are "true" and "false".

### 2025-08

- Dataset Files
  - The National Household Survey data file has been removed from OpenFEMA
- Dataset End-of-Life - Individuals and Households Program Valid Registrations V1, deprecated since May 2025, has reached end-of-life and has been removed. A newer version exists.

### 2025-07

- Datasets
  - HMA Subapplications Congressional Districts \[New\]
  - NFIP Residential Penetration Rates V1 \[Updated Version\] - New fields added.
  - Public Assistance Second Appeals Tracker \[New\]
  - Public Assistance Funded Projects Details V2 \[New Version\] - New fields have been added along with field name changes and datatype changes.
- Dataset Deprecation
  - An updated version of the Public Assistance Funded Projects Details dataset has been released. The prior version, V1, has been deprecated. It will remain until October 6, 2025, at which time it will no longer be available. Version 1 will continue to be updated during the deprecation period.
- API Framework Release 9.7.1 - Most of the changes were related to performance improvements and dataset releases. There are no new features to report.

### 2025-05

- Datasets
  - 2024 Annual NFIRS Public Data \[Yearly Update\]
  - 2014 - 2024 NFIRS Public Data Request GeoPackage files \[New\]
  - Individual Assistance Multiple Loss Flood Properties V1 \[New\]
  - Individuals and Households Program Valid Registrations V2 \[New Version\] - Many new fields have been added along with field name changes and datatype changes.
  - NFIP Residential Penetration Rates V1 \[Quarterly Update\]
- Dataset Deprecation
  - An updated version of Individuals and Households Program Valid Registrations has been released. The prior version, V1, has been deprecated. It will remain until August 18, 2025, at which time it will no longer be available. NOTE: The previous version of the dataset will not continue to be updated during the deprecation period. It is frozen as of May 17, 2025.
- API Framework Release 9.5.0 - Most of the changes were related to performance improvements. There are no new features to report.

### 2025-03

- Datasets
  - OpenFEMA Data Set Codes V1 – A new metadata endpoint that provides verbose descriptions of codes used in many of our larger datasets. Filtering on a dataset name, version, field name, and code will return the value.
  - FEMA Web Disaster Declarations V1 \[Update\] – Links to the fema.gov disaster page, geospatial shape files, geospatial KMZ files, and GeoJson files have been added.
  - Public Assistance Funded Projects Details V1 \[Update\] – New field to show mitigated amounts.
  - Emergency Management Performance Grants \[Bi-Annual Refresh\]
  - FY2024 Preparedness (Non-Disaster) / Assistance to Firefighter Grants \[Yearly Update\]
- API Framework Release 9.4.0 - Functionality to perform a “not in” has been added. See the documentation for examples.

### 2024-12

- Datasets
  - NFIP Community Layer Comprehensive V1 \[Yearly Update\]
  - NFIP Community Layer No Overlaps Split V1 \[Yearly Update\]
  - NFIP Community Layer No Overlaps Whole V1 \[Yearly Update\]
  - NFIP Multiple Loss Properties V1 \[Yearly Update\]
- Dataset End-of-Life - Public Assistance Grant Award Activities V1, deprecated since October 2024, has reached end-of-life and has been removed. A newer version exists.
- API Framework Release 9.3.8 - Updated/simplified the $filter "in" and "contains" syntax with regard to JSON array elements. See the documentation for examples.

### 2024-11

- Datasets

  - Declaration Denials V1 \[Update\] - Expanded query to return data back to 1953.
  - Hazard Mitigation Assistance Projects V4 \[Update\] - Added fields: Initial Obligation Date, Initial Obligation Amount

  - Hazard Mitigation Assistance Projects Financial Transactions V1 \[New\]
  - HMA Subapplications V2 \[Update\] - Added fields: Subapplication Title, Management Federal Share Amount, Management Non-Federal Share Amount, Selection Program Activity, Selection Fund Code
  - HMA Subapplications By NFIP CRS Communities V1 \[Update\] - Added fields: CRS Community, CRS Rating, Congressional District

  - HMA Subapplications Financial Transactions V1 \[Update\] - Added fields: Payment Number
  - NFIP Residential Penetration Rates V1 \[New\]
- API Framework Release 9.3.0 - Most of the changes were related to performance improvements. There are no new features to report.

### 2024-10

- Datasets
  - 2023 Annual NFIRS Public Data \[Yearly Update\]
  - FEMA Web Disaster Declarations - V1 \[Update\] – Adds a new Declaration Request Date field.
  - Hazard Mitigation Plan Statuses - V1 \[Update\] – Adds two new fields: Adoption Date and Jurisdiction Approval date.
  - Public Assistance Grant Award Activities - V2 \[New Version\] - Originally published to satisfy SIRA legislation, it contained the last 7 days of grant award data. This new version eliminates the 7-day limitation, providing data back to 1998. Additionally, several new fields have been added.
- Dataset Deprecation
  - An updated version of Public Assistance Grant Award Activities has been released. The prior version, V1, has been deprecated. It will remain until December 13, 2024, at which time it will no longer be available. The previous version of the dataset will continue to be updated until it is removed.
- Dataset End-of-Life - Mission Assignments V1, deprecated since June 2024, has reached end-of-life and has been removed. A newer version exists.
- API Framework Release 9.2.0 - Most of the changes were related to performance improvements. There are no new features to report.

### 2024-09

- Datasets
  - Emergency Management Performance Grants \[Bi-Annual Refresh\]

### 2024-08

- Datasets
  - Disaster Declarations Summaries v2 \[Update\] - Added 3 new fields:  Region, Incident Identifier (event identifier before they become official disasters), and Declared Incident Types to include other, non-primary incident types defined for the disaster.
  - FEMA Web Disaster Declarations v1 \[Update\] – Adds a new Declared Incident Types field to include other, non-primary incident types defined for the disaster.
  - Hazard Mitigation Plan Statuses v1 \[Update\] – Added a Population Coverage field to express community population as a percentage of the total population for a state.
  - Mission Assignments v2 \[Update\] – Includes a new field, Support Function to indicate the Emergency Support Function (ESF) or the Recovery Support Function (RSF) supporting the mission.
- Dataset Deprecation
  - A newer version of the Mission Assignments dataset was released in June 2024; the prior version has been deprecated. The old version will remain until September 30, 2024, at which time it will no longer be available. The previous version of the dataset will continue to be updated until it is removed.
- Dataset End-of-Life - The following deprecated datasets (since May 2024) have reached end-of-life and have been removed. New versions do exist.
  - Hazard Mitigation Assistance Mitigated Properties v3
  - Hazard Mitigation Assistance Projects v3
  - Hazard Mitigation Assistance Projects by NFIP CRS Communities v1
- API Framework Release 9.1.0 - Most of the changes were related to performance improvements. There are no new features to report.

### 2024-06

- Datasets
  - Mission Assignments Version 2 \[New\] - The new version contains additional fields, datatype changes, and includes surge funding. Please see the dataset page for a detailed description.
- Dataset End-of-Life
  - Community Emergency Response Team (CERT)

### 2024-04

- Datasets
  - Hazard Mitigation Assistance Mitigated Properties \[New\] - Updated version released to include "Property Part of Project" field. Filter changed to expose pending/non-funded projects.
  - Hazard Mitigation Assistance Projects \[New\] - Filter changed to expose pending/non-funded projects.
  - Hazard Mitigation Assistance Projects by NFIP CRS Communities \[New\] - Filter changed to expose pending/non-funded projects.
- Dataset Deprecation
  - The previous versions of the newly updated Hazard Mitigation Assistance datasets have been deprecated and will be removed on July 31, 2024.
- Dataset End-of-Life
  - HMA Subapplications - V1

### 2024-03

- Dataset Deprecation
  - Community Emergency Response Team (CERT) - This OpenFEMA dataset has been deprecated as of March 1, 2024. The files and page will be removed on June 1, 2024.
- Dataset End-of-Life
  - Individuals and Households Program - Flood Damage - This file only dataset has been deprecated since June 2022 and has been removed. The information it contains can be found in the [Individuals and Households Program - Valid Registrations - v1 \| FEMA.gov](https://www.fema.gov/openfema-data-page/individuals-and-households-program-valid-registrations-v1) dataset. Filtering on the floodDamage field, aggregating by the state or disaster, counting the records, and summarizing the floodDamageAmount field will produce the same results that are reflected in the Flood Damage dataset.
- Datasets
  - Emergency Management Performance Grants \[Bi-Annual Refresh\]
  - FY2023 Preparedness (Non-Disaster) / Assistance to Firefighter Grants \[Yearly Update\]

### 2024-02

- Datasets
  - Hazard Mitigation Plan Statuses \[Update\] - New fields have been added: Community Population, Community MPP GeoID, Source, and FEMA Community Identifier.
  - HMA Subapplications \[New\] - Updated version released to include new fields: Selection Funding Category, Applicant UEI, Subapplicant UEI, and Total Payment Amount. Additionally, the data type changed for Nature-Based Solutions and the Cost-Effectiveness Not Applicable field was removed.
  - HMA Subapplications Financial Transactions \[New\]
  - NFIP Community Layer Comprehensive \[New\]
  - NFIP Community Layer No Overlaps Split \[New\]
  - NFIP Community Layer No Overlaps Whole \[New\]
  - NFIP Multiple Loss Properties \[New\]
- API Framework Release 9.0
  - The $allrecords parameter is being added as a BETA feature. This query argument forces all records to be returned as part of a download rather than adhering to the maximum return limit. It is an attempt to reduce the difficulty in downloading large sets of data. Please see the [OpenFEMA API Documentation \| FEMA.gov](https://www.fema.gov/about/openfema/api) for details.

### 2024-01

- Disaster Declarations Summaries - V1 endpoint removed due to end-of-life

### 2023-12

- 2023 National Household Survey \[Yearly Update\]

### 2023-11

- 2022 Annual NFIRS Public Data \[Yearly Update\]

### 2023-09

- Datasets
  - 2022 National Household Survey \[Yearly Update\]
  - 2023 FIMA NFIP Reinsurance Placement Information \[Yearly Update\]
  - Emergency Management Performance Grants \[Bi-Annual Refresh\]
  - FIMA NFIP Reinsurance Placement Information \[Yearly Update\]
  - HMA Subapplications \[New\]
  - HMA Subapplications by NFIP CRS Communities \[New\]
  - HMA Subapplications Project Site Inventories \[New\]
- Dataset End-of-Life - The following datasets have long been deprecated and the endpoints will be removed soon. Currently, a call to these endpoints will return a metadata response containing deprecation information but will not return data.
  - EmergencyManagementPerformanceGrants – V1
  - FemaRegions – V1
  - FimaNfipClaims – V1
  - FimaNfipPolicies – V1
  - HazardMitigationAssistanceMitigatedProperties – V1
  - HazardMitigationAssistanceMitigatedProperties – V2
  - HazardMitigationAssistanceProjects – V1
  - HazardMitigationAssistanceProjects – V2
  - HazardMitigationGrantProgramDisasterSummaries – V1
  - HazardMitigationGrantProgramPropertyAcquisitions – V1
  - HazardMitigationGrants – V1
  - HousingAssistanceOwners – V1
  - HousingAssistanceRenters – V1
  - RegistrationIntakeIndividualsHouseholdPrograms – V1
- API Framework Release 8.2
  - ODATA support for the "in()" operator has been added to the API filter capabilities. See the [OpenFEMA API Documentation](https://www.fema.gov/about/openfema/api#filter) for the $filter parameter for more information.
  - The $inlinecount parameter is being deprecated. The $count parameter is its replacement. See the documentation for acceptable values.
  - Added support for the parquet file format. This format returns data in a column-oriented fashion. Currently, no encoding is applied to data fields and the file is compressed with the Snappy format.
  - A special endpoint was added to return OpenFEMA metadata in an OpenAPI Specification 3.0 format. See the [API documentation](https://www.fema.gov/about/openfema/api#openapi) for details.

### 2023-08

- Emergency Management Performance Grants \[Bi-Annual Refresh\]

### 2023-06

- NFIP Community Status Book \[New\]

### 2023-05

OpenFEMA API framework version 8.1 has been released. This release includes updates to four existing datasets, and the deprecation of two datasets:

- Declaration Denials \[Update\] – A “Tribal Request” flag was added to indicate requests submitted directly to the President, independently of a state, by a Tribal Nation.
- Disaster Declarations Summaries \[Update\] – A “Tribal Request” flag was added to indicate requests submitted directly to the President, independently of a state, by a Tribal Nation.
- FIMA NFIP Redacted Policies Version 2 \[Update\] – This is a new version of the previous dataset. It contains many additional fields, field name and data type changes, and enhanced field descriptions. These fields have been added to the Policies file: Policy Status, Cancellation/Voidance Reason Code, Subsidized Rate Type, ICC Premium, Reserve Fund Assessment, Community Probation Surcharge, Premium Payment Indicator, Replacement Cost, Basic Building Rate, Additional Building Rate, Basic Contents Rate, Additional Contents Rate, Enclosure Type Code, Building Description Code, Insurance to Value Code, Post-FIRM V Zone Indicator, Floodproofed Indicator, Waiting Period Type, Rollover/Transfer Code, Endorsement Effective Date, FEMA Region, Property Purchase Date, Rental Property Indicator, Tenant Indicator, State-Owned Indicator, Condominium Coverage Type Code, Disaster Assistance Coverage Required Code, Mandatory Purchase Flag, Grandfathering Type Code, Rated NFIP Community ID, Current NFIP Community ID, Rated NFIP Community Name, Program Type Indicator, Map Panel Number, Map Panel Suffix, Census Block Group FIPS, and Current Flood Zone. _Version 1 is deprecated and will be removed in September 2023_.
- FIMA NFIP Redacted Claims Version 2 \[Update\] – This is a new version of the previous dataset. It contains many additional fields, field name and data type changes, and enhanced field descriptions. These fields have been added to the Claims file: Building Damage Amount, Building Deductible Code, Net Building Payment Amount, Building Property Value, Cause of Damage, Condominium Coverage Type Code, Contents Damage Amount, Contents Deductible Code, Net Contents Payment Amount, Contents Property Value, Disaster Assistance Coverage Required Code, Event Designation Number (EDN), Flood Insurance Claims Office (FICO) Number, Flood Characteristics Indicator, Flood Water Duration, Floodproofed Indicator, Flood Event, ICC Coverage, Net ICC Payment Amount, Rated NFIP Community ID, Current NFIP Community ID, Rated NFIP Community Name, Contents Non-Payment Reason, Building Non-Payment Reason, Number of Units, Building Replacement Cost, Contents Replacement Cost, Replacement Cost Basis, State-Owned Indicator, Water Depth, Census Block Group FIPS, Current Flood Zone, Building Description Code, Rental Property Indicator. _Version 1 is deprecated and will be removed in September 2023._

In addition to the new datasets, dataset updates, general bug fixes, and performance improvements, version 8.1 of the API framework also includes the following notable changes/fixes:

- Fixed an error related to browser downloads when using the $filename API parameter.
- Fixed an issue that caused the API $filter to fail if the sought value contained a forward slash (/).
- The maximum limit for returned records ($top) has been expanded. Previously, the default number of records returned and the maximum that could be returned at one time was 1,000. Now, if no $top value is specified, 1,000 records will be returned. However, the maximum limit has been increased to 10,000 records. This should reduce the number of situations in which “paging” must be performed to download larger datasets and will reduce the number of iterations for situations where paging is still required. This value may be expanded in the future after we assess the impact to our systems.

### 2023-04

- Emergency Management Performance Grants \[Bi-Annual Refresh\]
- FY2022 Preparedness (Non-Disaster) / Assistance to Firefighter Grants \[Yearly Update\]

### 2023-03

OpenFEMA API framework version 8.0 has been released. In addition to general bug fixes and performance improvements, version 8.0 of the API framework addresses the following:

- Invalid/unsupported query string parameters will no longer be accepted. An error will be returned indicating the invalid parameter.
- Changes to the handling of $filter argument data types. The values provided for a filter argument must be quoted or not quoted according to the field data type. The new framework logic will not allow strings for Booleans. Only a Boolean value or a number corresponding to a Boolean (i.e., true/false 0/1) will be accepted. Similarly, numeric values like fiscal years will fail if expressed as a string instead of a number.
- Enhanced error messaging when query strings are invalid.
- Fixed an error related to the JSONA file format.
- Introduced JSONL as a new file format which will be particularly useful for streaming data.
- The returned field order is now specified by a metadata element. Prior to this version, fields were returned in no particular order. Your processes may be affected if they expected a specific field order. One possible workaround is to use the $select parameter to specify the field order you prefer.

### 2022-11

- Non-Disaster and Assistance to Firefighter Grants \[Re-released as an API\]
- 2021 Annual NFIRS Public Data \[Yearly Update\]

### 2022-10

- API Framework Release 7.1.0
  - The $metadata=off parameter has been fixed.
  - Issues related to the lastRefreshDate failing to update for several datasets (Registration Intake and Individuals Household Program (RI-IHP), Housing Assistance Program Data - Owners, Housing Assistance Program Data - Renters, Individuals and Households Programs - Valid Registrations) has been fixed.
  - The issue related to invalid JSON output being returned when the $filename parameter was specified has been fixed.
  - The IPAWS Archived Alerts CAP message object names (info, area, and parameter) now correspond to the OpenFEMA dataset structure.
- Datasets
  - Declaration Denials \[New\]
  - Emergency Management Performance Grants Version 2 \[Update and Bi-Annual Refresh\] _(Version 1 is deprecated and will be removed in January 2023)_
  - FEMA Web Disaster Declarations \[Update\]
  - Hazard Mitigation Assistance Mitigated Properties Version 3 \[Update\] _(Version 2 is deprecated and will be removed in January 2023)_
  - Hazard Mitigation Assistance Projects Version 3 \[Update\] _(Version 2 is deprecated and will be removed in January 2023)_
  - Hazard Mitigation Grant Program - Disaster Summaries Version 2 \[Update\] _(Version 1 is deprecated and will be removed in January 2023)_
  - Public Assistance Grant Award Activities \[Update and New API\]

### 2022-09

- 2021 National Household Survey \[Yearly Update\]

### 2022-07

- API Framework Release 7.0.6
  - Fixed duplicate loading issue
  - Fixed issue for field holding empty results array in response
  - Setting max cache age to 1 day
- API Framework Release 7.0.5
  - Extra fields returned in CSV files when only specific fields are requested using the $select parameter.
  - Metadata not always populated correctly when parameters use the URL encoded value of %24 instead of "$". Both are acceptable now.
  - Compound criteria being ignored if the "startswith( )" function is used as criteria.
  - Internal bug fixes and performance enhancements.
- API Framework Release 7.0.4
  - Fixed skip parameters .
  - Data is returned for csv results in the order specified by the $select parameter.
- API Framework Release 7.0.3
  - Platform migration

### 2022-04

- 2022 FIMA NFIP Reinsurance Placement Information \[Yearly Update\]
- Disaster Declarations Summaries v2 \[Update\]

### 2022-03

- 2020 Annual NFIRS Annual Public Data \[Yearly Update\]

### 2022-02

- Emergency Management Performance Grants \[Bi-Annual Refresh\]
- FY2021 Preparedness (Non-Disaster)/Assistance to Firefighter Grants \[New\]

### 2021-10

- Public Assistance Applicants Program Deliveries \[New\]

### 2021-09

- OpenFEMA has a presence on GitHub! Please visit [github.com/FEMA](https://github.com/FEMA "(opens in a new window)")
- Redacted versions of NFIP datasets are back online. The city field has been redacted - a fix is currently in the works.

### 2021-08

- Emergency Management Performance Grants \[Bi-Annual Refresh)\]
- 2020 National Household Survey \[Yearly Update\]
- Access to FimaNfipClaims and FimaNfipPolicies has been temporarily suspended.

### 2021-07

- API Framework Release 5.4.2
  - The full file download issues for the following very large datasets have been resolved. The updated download links are reflected in the “Full Data” section of the specific dataset webpage as well as in the “distribution” section of the OpenFEMA Data Sets metadata endpoint.
    - FimaNfipClaims
    - FimaNfipPolicies
    - IndividualsAndHouseholdsProgramValidRegistrations
    - IndividualAssistanceHousingRegistrantsLargeDisasters
- Datasets
  - 2013 Annual NFIRS Public Data (Fire Hazmat) \[Update\]
  - Individual Assistance Housing Registrants - Large Disasters \[Update\] - This file has been updated to refresh data and to include additional large disasters. Further, the data refresh frequency will now be weekly.

### 2021-06

- 1980 - 1988 Annual NFIRS Public Data (Fire Incidents) \[Update\]
- 2014 - 2019 Annual NFIRS Public Data (Fire Hazmat) \[Update\]
- Hazard Mitigation Plan Statuses \[Update\]

### 2021-05

- API Framework Release 5.3.0
- Mission Assignments \[Update\]

### 2021-04

- 2019 Annual NFIRS Public Data (All Incidents) \[Yearly Update\]
- 2019 National Household Survey \[Yearly Update\]
- 2021 FIMA NFIP Reinsurance Placement Information \[Yearly Update\]

### 2021-03

- Emergency Management Performance Grants \[Bi-Annual Refresh\]
- FY2020 Preparedness (Non-Disaster)/Assistance to Firefighter Grants \[Yearly Update\]
- FEMA Regions Version 2 \[Update\]

### 2020-07

- API Framework Release 5.2.0
- Hazard Mitigation Plan Statuses Version 1 \[New\]
- Housing Assistance Program Data – Owners Version 2 \[New\]
- Housing Assistance Program Data – Renters Version 2 \[New\]
- FIMA NFIP Redacted Policies Version 1 \[New API\]
- FIMA NFIP Redacted Claims Version 1 \[New API\]
- Individuals and Households Program - Valid Registrations Version 1 \[Update\]
- Registration Intake and Individual Household Program (RI-IHP) Version 2 \[New\]

### 2020-06

- API framework release 5.1.1. Features include:
  - Ability to query against a geo-spatial enabled dataset \[New\]
  - Enhanced dataset metadata \[Update\]
  - Comma-Separated Value support as a data format. Users can now request data to be returned in a CSV format using the $format parameter \[New\]
  - JSONA support as a data format. Users can now request data to be returned in a JSONA format using the $format parameter \[New\]
  - Query based searches. Users can specify a $filename parameter permitting the download of _only the fields and the filter specified_ \[New\]
  - $metadata parameter added to suppress the return of the data set metadata header object \[New\]
- Datasets
  - Hazard Mitigation Assistance Projects by NFIP CRS Communities Version 1 \[New\]
  - FEMA Regions Version 2 \[Update\]
  - FEMA Web Disaster Summaries Version 1 \[Update\]
  - IPAWS Archived Alerts Version 1 \[Update\]
  - Public Assistance Funded Projects Details \[Update\]
  - Public Assistance Funded Projects Summaries \[Update\]
- Documentation:
  - OpenFEMA Large Data Guide \[New\]
  - API Documentation \[Update\]

### 2020-04

- API Framework Release 5.0.0

### 2020-03

- IPAWS Archived Alerts Version 1 \[New\]

### 2020-02

- API framework release 4.0.0

### 2020-01

- Individuals and Households Program - Valid Registrations Version 1 \[New\]
- 2018 National Household Survey \[Yearly Update\]
- 2020 FIMA NFIP Reinsurance Placement Information \[Yearly Update\]
- Public Assistance Funded Projects Details Version 1 \[Update\]

### 2019-10

- Mission Assignments Version 1 \[New\]

### 2019-09

- Hazard Mitigation Assistance Mitigated Properties Version 2 \[Update\]
- Hazard Mitigation Assistance Projects Version 2 \[Update\]
- Hazard Mitigation Grant Program - Disaster Summaries Version 1 \[Update\]

Last updated November 13, 2026

### Thank you for your feedback!

### Error

alert message


Was this page helpful?

Yes

No

How can we help improve this page?


To protect your privacy, please do not include any personal information in your feedback. [Review our Privacy Policy for more details.](https://www.fema.gov/about/privacy-policy) 1000 characters allowed.


1000 characters allowed


Submit

[Return to top](https://www.fema.gov/about/openfema/changelog#)

![ Logo](https://www.fema.gov/profiles/femad8_gov/themes/fema_uswds/images/fema-logo-blue.svg)

Would you like to take a brief survey regarding your experience with fema.gov?