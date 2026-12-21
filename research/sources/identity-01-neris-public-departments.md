Source: https://hub.arcgis.com/datasets/0ac459746be44023a1b33ba00bb5f628
Title: NERIS Public Fire Departments | ArcGIS Hub
Fetched: 2026-11-29T02:07:18.673Z

[Skip Navigation](https://hub.arcgis.com/maps/0ac459746be44023a1b33ba00bb5f628/about#main-region)

This member's profile information is private.

Organization of privately shared content is not accessible.

Add to Favorites

Close


![NERIS Public Fire Departments thumbnail](https://www.arcgis.com/sharing/rest/content/items/0ac459746be44023a1b33ba00bb5f628/info/thumbnail/thumbnail.png?w=800)

# NERIS Public Fire Departments

![](https://hubcdn.arcgis.com/opendata-ui/assets/assets/images/no-user-thumb-1b54e3daeb4fba2aef609551ef7e24dc.jpg)

Private Member

Private Organization


## Summary

Fire departments, jurisdictional boundaries, and station data for active departments in the National Emergency Response Information System (NERIS)

# Fire Departments

This dataset captures essential information about fire departments operating in the United States, including headquarters locations, station locations, and jurisdictional boundaries.

NERIS is operated by UL Research Institutes’ Fire Safety Research Institute and is a collaboration with the U.S. Fire Administration and the American Fire Service.

## About NERIS

The National Emergency Response Information System (NERIS) is a mission-critical, all-hazards emergency reporting system built to meet the evolving needs of America's fire service. It replaces the 40-year-old legacy platform, the National Fire Incident Reporting System (NFIRS), with a modern solution that delivers timely intelligence, advanced analytics, and seamless interoperability to help departments respond more effectively to fire-related incidents and other emergencies.

NERIS is a secure, cloud-based platform that allows agencies to enter, manage, and use their own data. With a strong focus on fire and public safety, it provides new tools to improve decision-making, resource allocation, and preparedness at local, regional, and national levels.

This data is updated daily and will change as fire departments engage with the NERIS system. All data in these layers have been reported by fire departments or sourced through partnerships with the United States Fire Administration, National Association of State Foresters, the Timmons Group, and state fire marshals' offices. If you see inaccurate information about your fire department, you can update the data in your NERIS profile.

# Data Definitions

The data definition tables below display a list of fields, their aliases, and their definition in relation to their use within NERIS. More detailed explanations of each field, its use, and the overarching data structure can be found in the [NERIS Data Dictionary](https://neris.fsri.org/data-dictionary).

## Department - Point

Fire departments active in NERIS

| **NAME** | **ALIAS** | **DEFINITION** |
| neris\_id | neris\_id | Unique identifier for the agency in NERIS. Entity type plus state and county FIPS plus with random trailing characters. |
| name | name | Name of the agency. |
| address\_line\_1 | address\_line\_1 | Physical address of agency HQ. |
| address\_line\_2 | address\_line\_2 | Additional address information. |
| city | city | City in which agency is located. |
| state | state | State in which agency is located. |
| zip\_code | zip\_code | Zip Code in which agency is located. |
| time\_zone | time\_zone | Time zone the agency observes. |
| station\_count | station\_count | Number of stations in the agency. |
| unit\_count | unit\_count | Number of units in the agency. |
| internal\_id | internal\_id | Legacy FDID for linkage to other data sets. |
| entity\_type | entity\_type | Category which describes the organization of the agency. |
| department\_type | department\_type | Staffing type of the agency. |
| continue\_edu | continue\_edu | Whether the agency has a continuing education/training policy. |
| mail\_address\_line\_1 | mail\_address\_line\_1 | Mailing address of agency. |
| mail\_address\_line\_2 | mail\_address\_line\_2 | Additional mailing address information. |
| mail\_city | mail\_city | City of agency mailing address. |
| mail\_state | mail\_state | State of agency mailing address. |
| mail\_zip\_code | mail\_zip\_code | ZIP code of agency mailing address. |
| website | website | Website of the agency. |
| avl\_usage | avl\_usage | Describes whether the CAD utilizes AVL technology. |
| psap\_type | psap\_type | Type of dispatch center being requested. |
| protocol\_med | protocol\_med | Procedure/protocol followed for triage of emergency medical calls. |
| protocol\_fire | protocol\_fire | Procedure/protocol followed for triage of emergency fire calls. |
| psap\_capability | psap\_capability | Whether PSAP follows most recent NENA standards. |
| psap\_discipline | psap\_discipline | Whether dispatch is single entity or multiple entity. |
| psap\_jurisdiction | psap\_jurisdiction | Aggregation level of dispatch center. |
| population\_source | population\_source | Data source from which the population count was pulled. |
| population\_protected | population\_protected | Estimated number of people protected within the agency's coverage area. Agency provided. If left blank, calculated if boundary is provided. |
| ems\_only\_career\_ft | ems\_only\_career\_ft | Total number of active full-time career ems only staff in agency. |
| ems\_only\_career\_pt | ems\_only\_career\_pt | Total number of active part-time career ems only staff in agency. |
| ems\_only\_volunteer | ems\_only\_volunteer | Total number of active volunteer ems only staff in agency. |
| civilians\_career\_ft | civilians\_career\_ft | Total number of active full-time career civilians in agency. |
| civilians\_career\_pt | civilians\_career\_pt | Total number of active part-time career civilians in agency. |
| civilians\_volunteer | civilians\_volunteer | Total number of active volunteer civilians in agency. |
| firefighters\_career\_ft | firefighters\_career\_ft | Total number of active full-time career firefighters in agency. |
| firefighters\_career\_pt | firefighters\_career\_pt | Total number of active part-time career firefighters in agency. |
| firefighters\_volunteer | firefighters\_volunteer | Total number of active volunteer firefighters in agency. |
| assessment\_caas\_accredited | assessment\_caas\_accredited | Whether the agency is accredited through CAAS. |
| assessment\_cpse\_accredited | assessment\_cpse\_accredited | Whether the agency is accredited through CPSE. |
| shift\_count | shift\_count | Number of shifts the agency utilizes. |
| shift\_duration | shift\_duration | Duration of a shift in hours. |
| fire\_services | fire\_services | Set of fire department services the agency offers. |
| ems\_services | ems\_services | Set of types of EMS services offered. |
| investigation\_services | investigation\_services | Set of types of investigation services offered. |
| export\_date | export\_date | The date and time at which this data was updated from the NERIS database. |

## Station - Point

Stations in Fire departments active in NERIS

| **NAME** | **ALIAS** | **DEFINITION** |
| neris\_id | neris\_id | NERIS ID of the station. |
| station\_name | station\_name | Name of the station. |
| address\_line\_1 | address\_line\_1 | Physical address of station. |
| address\_line\_2 | address\_line\_2 | Additional address information. |
| city | city | City in which station is located. |
| state | state | State in which station is located. |
| zip\_code | zip\_code | Zip Code in which station is located. |
| unit\_count | unit\_count | Number of units at the station. |
| department\_neris\_id | department\_neris\_id | NERIS ID of the station's department. |
| department\_name | department\_name | Name of the station's department. |
| export\_date | export\_date | The date and time at which this data was updated from the NERIS database. |

## DepartmentJurisdiction - Polygon

Department jurisdictions (service areas) for fire departments active in NERIS

| **NAME** | **ALIAS** | **DEFINITION** |
| neris\_id | neris\_id | NERIS ID of the department. |
| name | name | Name of the department. |
| internal\_id | internal\_id | Legacy FDID for linkage to other data sets. |
| entity\_type | entity\_type | Category which describes the organization of the agency. |
| department\_type | department\_type | Staffing type of the agency. |
| region\_type | region\_type | Region set type for the multipolyon describing the department's jurisdiction. |
| export\_date | export\_date | The date and time at which this data was updated from the NERIS database. |

[Looking for something else?See other maps nearby](https://hub.arcgis.com/search?bbox=-179.2311%2C-89.00000000000001%2C179.8597%2C83.9587&collection=App%2CMap)

## Layers  4

- [Department](https://hub.arcgis.com/datasets/0ac459746be44023a1b33ba00bb5f628?layer=0)
- [Station](https://hub.arcgis.com/datasets/0ac459746be44023a1b33ba00bb5f628?layer=1)
- [DepartmentJurisdiction](https://hub.arcgis.com/datasets/0ac459746be44023a1b33ba00bb5f628?layer=2)
- [Unit](https://hub.arcgis.com/datasets/0ac459746be44023a1b33ba00bb5f628?layer=3)

- Map



Feature Service


- November 27, 2026 at 8:19:41 PM EST



Date Updated


- December 4, 2025 at 5:50:58 PM EST



Published Date


- Public



Anyone can see this content


- Close
Close













Defines how this content can be used

Custom License








View license details



- Relevant Area


Powered by
[Esri](https://www.esri.com/)

- [View Data Source\\
View Data Source\\
Select to open in a new tab](https://services5.arcgis.com/lPbcyJOcoLyZmvo6/arcgis/rest/services/NERIS%20Public%20Fire%20Departments/FeatureServer)

- [Open in ArcGIS Online\\
Open in ArcGIS Online\\
Select to open in a new tab](https://www.arcgis.com/home/item.html?id=0ac459746be44023a1b33ba00bb5f628)


- Application































TypeWeb Experience



Date updated10/14/2026



TagsFire Service, Fire Department, Community Risk Reduction, CRR, Risk Reduction, ArcGIS for Local Government, Local Government, Public Safety



Date created9/24/2026









### [PUBLIC - VDFP Community Risk Manager](https://hub.arcgis.com/apps/2dff37e7a10247689b92230a5f1d0071)







Public application used by members of the public to explore community risk factors and better understand risk conditions across Virginia.

- Map































TypeWeb Map



Date updated9/25/2026



TagsFire Service, Fire Department, Community Risk Reduction, CRR, Risk Reduction, ArcGIS for Local Government, Local Government, Public Safety



Date created9/24/2026









### [PUBLIC - VDFP Community Risk Manager Map](https://hub.arcgis.com/maps/a6ca1c853f424464ad1043d18ff1d53d)







Public/external web map supporting the PUBLIC - VDFP Community Risk Manager application. Used by any member of the public for exploring community risk factors within Virginia.

- Map































TypeWeb Map



Date updated6/11/2026



TagsFire Departments, Population, county, Jurisdiction



Date created6/5/2026









### [Population Protected by NERIS Fire Jurisdictions and Stations - Hancock & Washington Counties (Staffed Hubs)](https://hub.arcgis.com/maps/d7f7fdc94c8a42e990281e01b8f2929e)







An interactive web map analyzing fire department jurisdictions in Hancock and Washington Counties, Maine, to evaluate the total population served and the distribution of fire stations within each coverage area.

- Map































TypeWeb Map



Date updated6/6/2026



Tags



Date created10/10/2025









### [National Vol Fire Department Recruitment Webmap](https://hub.arcgis.com/maps/3ec9a1f9fb774ea0a83d9b267e9fe58b)


## See this Map in action

- Dataset































TypeFeature Service



Date updated11/28/2026



TagsNERIS, USFA, incident, incident report, fire department, emergency services, emergency response, public safety



Date created8/11/2026









### [NERIS Public Incident Basics](https://hub.arcgis.com/maps/241c7985c3b14da39ae67d2925a677e0)







Essential data from incident response reports submitted to the National Emergency Response Information System (NERIS)

- Dataset































TypeFile Geodatabase



Date updated6/23/2026



TagsNERIS, USFA, fire department, fire station, emergency services, emergency response, public safety, jurisdiction



Date created6/23/2026









### [GEODATABASE](https://hub.arcgis.com/datasets/68eb2473b6d64e5eb48e46e62c72268f)







Fire departments, jurisdictional boundaries, and station data for active departments in the National Emergency Response Information System (NERIS)

- Dataset































TypeFeature Service



Date updated8/3/2026



Tagsfire stations, Sandy Springs, public safety, emergency response, fire department, Georgia



Date created1/21/2022









### [Sandy Springs Fire Stations](https://hub.arcgis.com/maps/45437bf6dfc84e41a0fa6c759bcd22ed)







Point locations and reference details for fire stations within and around the Sandy Springs area.

- Dataset































TypeFeature Service



Date updated9/21/2026



TagsNERIS, USFA, fire department, fire station, emergency services, emergency response, public safety, jurisdiction



Date created8/28/2026









### [Fire Departments](https://hub.arcgis.com/maps/03076fd81f78439998cbc58ea748853b)







Source: NERIS


## You may be interested in

## Tags

- [NERIS](https://hub.arcgis.com/search?tags=neris)
- [USFA](https://hub.arcgis.com/search?tags=usfa)
- [fire department](https://hub.arcgis.com/search?tags=fire%20department)
- [fire station](https://hub.arcgis.com/search?tags=fire%20station)
- [emergency services](https://hub.arcgis.com/search?tags=emergency%20services)
- [emergency response](https://hub.arcgis.com/search?tags=emergency%20response)
- [public safety](https://hub.arcgis.com/search?tags=public%20safety)
- [jurisdiction](https://hub.arcgis.com/search?tags=jurisdiction)