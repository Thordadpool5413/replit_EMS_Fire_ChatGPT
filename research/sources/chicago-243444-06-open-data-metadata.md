# Evidence capture

- Source URL: https://data.cityofchicago.org/api/views/s4vu-giwb.json
- Retrieved: 2026-11-29 (direct public HTTP retrieval; webFetch callback returned HTTP 402 in this environment)
- HTTP status: 200
- Content type: application/json; charset=utf-8

{
  "id": "s4vu-giwb",
  "name": "Payments",
  "assetType": "dataset",
  "attribution": "City of Chicago",
  "attributionLink": "http://www.cityofchicago.org",
  "averageRating": 0,
  "category": "Administration & Finance",
  "createdAt": 1317369878,
  "description": "All vendor payments made by the City of Chicago from 1996 to present. Payments from 1996 through 2002 have been rolled-up and appear as \"2002.\" Total payment information is summarized for each vendor and contract number for data older than two years. These data are extracted from the City’s Vendor, Contract, and Payment Search.\r\n\r\nTime Period: 1996 to present.\r\n\r\nFrequency: Data is updated daily.\r\n\r\nRelated Applications: City of Chicago Vendor, Contract, and Payments Search (http://webapps.cityofchicago.org/VCSearchWeb/org/cityofchicago/vcsearch/controller/payments/begin.do?agencyId=city).",
  "diciBackend": false,
  "displayType": "table",
  "downloadCount": 82427,
  "hideFromCatalog": false,
  "hideFromDataJson": false,
  "licenseId": "SEE_TERMS_OF_USE",
  "locked": false,
  "newBackend": true,
  "numberOfComments": 0,
  "oid": 30416782,
  "provenance": "official",
  "publicationAppendEnabled": false,
  "publicationDate": 1545326805,
  "publicationGroup": 215792,
  "publicationStage": "published",
  "rowClass": "",
  "rowsUpdatedAt": 1795944689,
  "rowsUpdatedBy": "n9j5-zhen",
  "tableId": 15796380,
  "totalTimesRated": 0,
  "viewCount": 99551,
  "viewLastModified": 1774466693,
  "viewType": "tabular",
  "approvals": [
    {
      "reviewedAt": 1545326805,
      "reviewedAutomatically": true,
      "state": "approved",
      "submissionId": 951360,
      "submissionObject": "public_audience_request",
      "submissionOutcome": "change_audience",
      "submittedAt": 1545326805,
      "targetAudience": "public",
      "workflowId": 2226,
      "submissionDetails": {
        "permissionType": "READ"
      },
      "submissionOutcomeApplication": {
        "failureCount": 0,
        "status": "success"
      },
      "submitter": {
        "id": "scy9-9wg4",
        "displayName": "cocadmin"
      }
    }
  ],
  "clientContext": {
    "clientContextVariables": [],
    "inheritedVariables": {}
  },
  "columns": [
    {
      "id": 388684930,
      "name": "VOUCHER NUMBER",
      "dataTypeName": "text",
      "description": "",
      "fieldName": "voucher_number",
      "position": 1,
      "renderTypeName": "text",
      "tableColumnId": 1293935,
      "width": 202,
      "cachedContents": {
        "largest": "PVTX170504380",
        "non_null": "371055",
        "null": "120051",
        "top": [
          {
            "item": "Multiple",
            "count": "5670"
          },
          {
            "item": "PV38263800632",
            "count": "60"
          },
          {
            "item": "PV38243800719",
            "count": "51"
          },
          {
            "item": "PV38253800925",
            "count": "47"
          },
          {
            "item": "PV38253800288",
            "count": "46"
          },
          {
            "item": "PV38253800429",
            "count": "46"
          },
          {
            "item": "PV38253800192",
            "count": "46"
          },
          {
            "item": "PV38253801025",
            "count": "46"
          },
          {
            "item": "PV38253800460",
            "count": "46"
          },
          {
            "item": "PV38253800553",
            "count": "45"
          },
          {
            "item": "PV38243801129",
            "count": "45"
          },
          {
            "item": "PV38243801039",
            "count": "45"
          },
          {
            "item": "PV38253800601",
            "count": "45"
          },
          {
            "item": "PV38243801144",
            "count": "45"
          },
          {
            "item": "PV38253800673",
            "count": "45"
          },
          {
            "item": "PV38253801040",
            "count": "44"
          },
          {
            "item": "PV38263800164",
            "count": "44"
          },
          {
            "item": "PV38243801286",
            "count": "43"
          },
          {
            "item": "PV38253801024",
            "count": "40"
          },
          {
            "item": "PV38263800461",
            "count": "34"
          }
        ],
        "not_null": "673422",
        "smallest": "CV50245000027",
        "count": "491106",
        "cardinality": "491106"
      },
      "format": {
        "align": "left"
      }
    },
    {
      "id": 388684931,
      "name": "AMOUNT",
      "dataTypeName": "number",
      "description": "",
      "fieldName": "amount",
      "position": 3,
      "renderTypeName": "number",
      "tableColumnId": 1462736,
      "width": 140,
      "cachedContents": {
        "largest": "426000671.31",
        "non_null": "491106",
        "null": "0",
        "top": [
          {
            "item": "50",
            "count": "15552"
          },
          {
            "item": "500",
            "count": "4609"
          },
          {
            "item": "450",
            "count": "3465"
          },
          {
            "item": "230",
            "count": "3460"
          },
          {
            "item": "175",
            "count": "3415"
          },
          {
            "item": "255",
            "count": "3149"
          },
          {
            "item": "775",
            "count": "2872"
          },
          {
            "item": "300",
            "count": "2584"
          },
          {
            "item": "250",
            "count": "2541"
          },
          {
            "item": "1550",
            "count": "2443"
          },
          {
            "item": "1500",
            "count": "2394"
          },
          {
            "item": "100",
            "count": "2337"
          },
          {
            "item": "750",
            "count": "2267"
          },
          {
            "item": "1000",
            "count": "2196"
          },
          {
            "item": "200",
            "count": "2172"
          },
          {
            "item": "150",
            "count": "2017"
          },
          {
            "item": "70",
            "count": "1583"
          },
          {
            "item": "6000",
            "count": "1416"
          },
          {
            "item": "5000",
            "count": "1402"
          },
          {
            "item": "280",
            "count": "1353"
          }
        ],
        "not_null": "827616",
        "smallest": "-105167.71",
        "count": "491106",
        "cardinality": "491106"
      },
      "format": {
        "precisionStyle": "currency",
        "currencyStyle": "USD",
        "noCommas": "false",
        "precision": "2",
        "align": "right"
      }
    },
    {
      "id": 388684932,
      "name": "CHECK DATE",
      "dataTypeName": "text",
      "description": "",
      "fieldName": "check_date",
      "position": 4,
      "renderTypeName": "text",
      "tableColumnId": 1300991,
      "width": 151,
      "cachedContents": {
        "largest": "2024",
        "non_null": "491106",
        "null": "0",
        "top": [
          {
            "item": "2002",
            "count": "30641"
          },
          {
            "item": "03/21/2023",
            "count": "7244"
          },
          {
            "item": "2023",
            "count": "5337"
          },
          {
            "item": "2022",
            "count": "4770"
          },
          {
            "item": "2015",
            "count": "4635"
          },
          {
            "item": "2017",
            "count": "4584"
          },
          {
            "item": "2019",
            "count": "4542"
          },
          {
            "item": "2018",
            "count": "4486"
          },
          {
            "item": "2024",
            "count": "4172"
          },
          {
            "item": "2008",
            "count": "4057"
          },
          {
            "item": "2020",
            "count": "4050"
          },
          {
            "item": "2014",
            "count": "4031"
          },
          {
            "item": "2011",
            "count": "3962"
          },
          {
            "item": "2021",
            "count": "3946"
          },
          {
            "item": "2005",
            "count": "3906"
          },
          {
            "item": "2016",
            "count": "3895"
          },
          {
            "item": "2009",
            "count": "3891"
          },
          {
            "item": "2013",
            "count": "3890"
          },
          {
            "item": "2007",
            "count": "3884"
          },
          {
            "item": "2010",
            "count": "3839"
          }
        ],
        "not_null": "827616",
        "smallest": "01/02/2024",
        "count": "491106",
        "cardinality": "491106"
      },
      "format": {}
    },
    {
      "id": 388684933,
      "name": "DEPARTMENT NAME",
      "dataTypeName": "text",
      "description": "",
      "fieldName": "department_name",
      "position": 5,
      "renderTypeName": "text",
      "tableColumnId": 1293938,
      "width": 318,
      "cachedContents": {
        "largest": "PLANNING & DEVELOPMENT",
        "non_null": "193156",
        "null": "297950",
        "top": [
          {
            "item": "DEPARTMENT OF FAMILY AND SUPPORT SERVICES",
            "count": "40097"
          },
          {
            "item": "DEPT OF GENERAL SERVICES",
            "count": "17474"
          },
          {
            "item": "CHICAGO DEPARTMENT OF AVIATION",
            "count": "15681"
          },
          {
            "item": "CHICAGO DEPARTMENT OF PUBLIC HEALTH",
            "count": "15639"
          },
          {
            "item": "CHICAGO DEPARTMENT OF TRANSPORTATION",
            "count": "11871"
          },
          {
            "item": "DEPARTMENT OF WATER MANAGEMENT",
            "count": "9643"
          },
          {
            "item": "DEPARTMENT OF HUMAN RESOURCES",
            "count": "7134"
          },
          {
            "item": "DEPARTMENT OF PLANNING AND DEVELOPMENT",
            "count": "6135"
          },
          {
            "item": "DEPARTMENT OF FLEET AND FACILITY MANAGEMENT",
            "count": "6094"
          },
          {
            "item": "DEPARTMENT OF BUILDINGS",
            "count": "5489"
          },
          {
            "item": "DEPARTMENT OF HOUSING",
            "count": "4880"
          },
          {
            "item": "CHICAGO FIRE DEPARTMENT",
            "count": "4075"
          },
          {
            "item": "PLANNING & DEVELOPMENT",
            "count": "4041"
          },
          {
            "item": "DEPT OF FLEET MGMT",
            "count": "3941"
          },
          {
            "item": "DEPARTMENT OF CULTURAL AFFAIRS",
            "count": "3789"
          },
          {
            "item": "CHICAGO POLICE DEPARTMENT",
            "count": "3478"
          },
          {
            "item": "DEPT OF BUSINESS & INFORMATION SERVICES",
            "count": "3061"
          },
          {
            "item": "DEPARTMENT OF CULTURAL AFFAIRS AND SPECIAL EVENTS",
            "count": "3020"
          },
          {
            "item": "DEPARTMENT OF STREETS AND SANITATION",
            "count": "2631"
          },
          {
            "item": "DEPARTMENT OF FINANCE",
            "count": "2293"
          }
        ],
        "not_null": "181880",
        "smallest": "ADMINISTRATIVE ADJUDICATION",
        "count": "491106",
        "cardinality": "491106"
      },
      "format": {}
    },
    {
      "id": 388684934,
      "name": "CONTRACT NUMBER",
      "dataTypeName": "text",
      "description": "DV indicates Direct Voucher. Direct Vouchers are used to pay for miscellaneous products and services that are not associated with a signed contract between the City and the Payee. Examples include debt service, utilities, third party payroll expenditures, court and legal settlements, and small payments such as travel reimbursements.",
      "fieldName": "contract_number",
      "position": 6,
      "renderTypeName": "text",
      "tableColumnId": 1293942,
      "width": 156,
      "cachedContents": {
        "largest": "Z952390273C",
        "non_null": "491106",
        "null": "0",
        "top": [
          {
            "item": "DV",
            "count": "238254"
          },
          {
            "item": "167490",
            "count": "4846"
          },
          {
            "item": "192525",
            "count": "3199"
          },
          {
            "item": "204694",
            "count": "1973"
          },
          {
            "item": "134953",
            "count": "1903"
          },
          {
            "item": "33232",
            "count": "1457"
          },
          {
            "item": "303489",
            "count": "1412"
          },
          {
            "item": "129972",
            "count": "1335"
          },
          {
            "item": "143257",
            "count": "1278"
          },
          {
            "item": "145306",
            "count": "1144"
          },
          {
            "item": "129971",
            "count": "1053"
          },
          {
            "item": "103814",
            "count": "1012"
          },
          {
            "item": "117688",
            "count": "952"
          },
          {
            "item": "167481",
            "count": "944"
          },
          {
            "item": "32528",
            "count": "935"
          },
          {
            "item": "131988",
            "count": "879"
          },
          {
            "item": "69568",
            "count": "858"
          },
          {
            "item": "248018",
            "count": "837"
          },
          {
            "item": "29859",
            "count": "831"
          },
          {
            "item": "74381",
            "count": "726"
          }
        ],
        "not_null": "827616",
        "smallest": "10",
        "count": "491106",
        "cardinality": "491106"
      },
      "format": {}
    },
    {
      "id": 388684935,
      "name": "VENDOR NAME",
      "dataTypeName": "text",
      "description": "",
      "fieldName": "vendor_name",
      "position": 7,
      "renderTypeName": "text",
      "tableColumnId": 1293941,
      "width": 362,
      "cachedContents": {
        "largest": "ZYLINSKA, KLAUDIA",
        "non_null": "491106",
        "null": "0",
        "top": [
          {
            "item": "HERC RENTALS INC",
            "count": "5529"
          },
          {
            "item": "COMMONWEALTH. EDISON CO.",
            "count": "4095"
          },
          {
            "item": "PEOPLES GAS",
            "count": "3712"
          },
          {
            "item": "ODP BUSINESS SOLUTIONS LLC",
            "count": "3263"
          },
          {
            "item": "INGRAM LIBRARY SERVICES, INC",
            "count": "3103"
          },
          {
            "item": "COLONIAL OIL INDUSTRIES, INC.",
            "count": "2389"
          },
          {
            "item": "ROOT BROTHERS.MANUFACTURING & SUPPLY CO.",
            "count": "2317"
          },
          {
            "item": "CHICAGO UNITED INDUSTRIES LLC",
            "count": "2294"
          },
          {
            "item": "Signature Flight Support LLC",
            "count": "1973"
          },
          {
            "item": "COMCAST OF CHICAGO INC",
            "count": "1931"
          },
          {
            "item": "TRANE U.S. INC",
            "count": "1909"
          },
          {
            "item": "METROPOLITAN FAMILY SERVICES",
            "count": "1837"
          },
          {
            "item": "CHICAGO UNITED INDUSTRIES, LIMITED",
            "count": "1755"
          },
          {
            "item": "AT&T Enterprises, LLC",
            "count": "1719"
          },
          {
            "item": "VERIZON WIRELESS",
            "count": "1621"
          },
          {
            "item": "CDW GOVERNMENT, LLC.",
            "count": "1606"
          },
          {
            "item": "AIR ONE EQUIPMENT INC",
            "count": "1445"
          },
          {
            "item": "SGA YOUTH & FAMILY SERVICES, NFP",
            "count": "1432"
          },
          {
            "item": "SILK SCREEN EXPRESS, INC.",
            "count": "1389"
          },
          {
            "item": "BOARD OF TRUSTEES OF THE UNIV. OF ILLINOIS",
            "count": "1334"
          }
        ],
        "not_null": "827616",
        "smallest": "1000 SOUTH CLARK STREET",
        "count": "491106",
        "cardinality": "491106"
      },
      "format": {}
    }
  ],
  "grants": [
    {
      "inherited": false,
      "type": "viewer",
      "flags": [
        "public"
      ]
    }
  ],
  "license": {
    "name": "See Terms of Use"
  },
  "metadata": {
    "rdfSubject": "0",
    "rdfClass": "",
    "custom_fields": {
      "Metadata": {
        "Time Period": "1996 to present",
        "Changes and Other Historical Information Useful to Understanding This Dataset": "https://www.google.com/search?q=site:data.cityofchicago.org/stories+\"Related+dataset+ID+s\"+\"s4vu-giwb\"",
        "Frequency": "Data is updated daily",
        "Data Owner": "Finance"
      }
    },
    "availableDisplayTypes": [
      "table",
      "fatrow",
      "page"
    ]
  },
  "owner": {
    "id": "scy9-9wg4",
    "displayName": "cocadmin",
    "profileImageUrlLarge": "/api/users/scy9-9wg4/profile_images/LARGE",
    "profileImageUrlMedium": "/api/users/scy9-9wg4/profile_images/THUMB",
    "profileImageUrlSmall": "/api/users/scy9-9wg4/profile_images/TINY",
    "screenName": "cocadmin",
    "type": "interactive",
    "flags": [
      "acceptedEula",
      "mayBeStoriesCoOwner"
    ]
  },
  "query": {},
  "rights": [
    "read"
  ],
  "tableAuthor": {
    "id": "scy9-9wg4",
    "displayName": "cocadmin",
    "profileImageUrlLarge": "/api/users/scy9-9wg4/profile_images/LARGE",
    "profileImageUrlMedium": "/api/users/scy9-9wg4/profile_images/THUMB",
    "profileImageUrlSmall": "/api/users/scy9-9wg4/profile_images/TINY",
    "screenName": "cocadmin",
    "type": "interactive",
    "flags": [
      "acceptedEula",
      "mayBeStoriesCoOwner"
    ]
  },
  "tags": [
    "payments",
    "vendors"
  ],
  "flags": [
    "default",
    "ownerMayBeContacted",
    "restorable",
    "restorePossibleForType"
  ]
}
