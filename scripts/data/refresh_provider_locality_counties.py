"""Build directory-only county context for registry and EMS roster ZIP/city pairs.

Pass the original USGS PopulatedPlaces_National_Text.zip, Census 2020 land-area
ZCTA/county relationship file, and matching Census 2024 500k national place and
county shapefile archives, and the Census 2020 500k ZIP-area shapefile. Requires
pyshp and shapely.
"""
import argparse
from collections import defaultdict
import csv
import gzip
import hashlib
import io
import json
from pathlib import Path
import re
import unicodedata
from zipfile import ZipFile

import shapefile
from shapely import make_valid
from shapely.geometry import Point, shape
from shapely.strtree import STRtree

ROOT = Path(__file__).resolve().parents[2]
APP = ROOT / "artifacts/ems-territory-intelligence"
SOURCES = {
    "PopulatedPlaces_National_Text.zip": "https://prd-tnm.s3.amazonaws.com/StagedProducts/GeographicNames/Topical/",
    "tab20_zcta520_county20_natl.txt": "https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/",
    "cb_2024_us_place_500k.zip": "https://www2.census.gov/geo/tiger/GENZ2024/shp/",
    "cb_2024_us_county_500k.zip": "https://www2.census.gov/geo/tiger/GENZ2024/shp/",
    "cb_2020_us_zcta520_500k.zip": "https://www2.census.gov/geo/tiger/GENZ2020/shp/",
}


def locality(value):
    normalized = unicodedata.normalize("NFKD", value).lower()
    return re.sub(r"[^a-z0-9]", "", normalized)


def load_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def digest(path):
    with path.open("rb") as handle:
        return hashlib.file_digest(handle, "sha256").hexdigest()


def census_county_index(path, states):
    by_state = defaultdict(list)
    with shapefile.Reader(str(path)) as reader:
        for record in reader.iterShapeRecords():
            fields = record.record.as_dict()
            if fields["STATEFP"] in states:
                by_state[fields["STATEFP"]].append((fields["GEOID"], make_valid(shape(record.shape.__geo_interface__))))
    return {state: (rows, STRtree([geometry for _, geometry in rows])) for state, rows in by_state.items()}


def build(gnis, zcta, places, counties, zip_shapes):
    valid_counties = load_json(ROOT / "scripts/fixtures/census-2026-county-identities.json")["counties"]
    numeric_by_postal = {row["USPS"]: row["GEOID"][:2] for row in valid_counties}
    fips_codes = {row["GEOID"] for row in valid_counties}
    massachusetts_address_evidence = load_json(
        ROOT / "scripts/fixtures/massachusetts-address-county-geocodes.json"
    )
    if (
        massachusetts_address_evidence.get("authority") != "U.S. Census Bureau Census Geocoder"
        or massachusetts_address_evidence.get("sourceUrl")
        != "https://geocoding.geo.census.gov/geocoder/geographies/onelineaddress"
        or massachusetts_address_evidence.get("benchmark") != "Public_AR_Current"
        or massachusetts_address_evidence.get("vintage") != "Current_Current"
        or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", massachusetts_address_evidence.get("retrievedAt", ""))
    ):
        raise ValueError("Invalid Massachusetts Census address-geocode source metadata")
    if set(massachusetts_address_evidence["matches"]) & set(massachusetts_address_evidence["unresolved"]):
        raise ValueError("Massachusetts Census address results cannot be both matched and unresolved")
    if any(
        not re.fullmatch(r"AMB-\d{4}", identifier)
        or evidence.get("countyFips") not in fips_codes
        or not evidence.get("countyFips", "").startswith("25")
        or not re.fullmatch(r".+, MA, \d{5}", evidence.get("matchedAddress", ""))
        for identifier, evidence in massachusetts_address_evidence["matches"].items()
    ):
        raise ValueError("Invalid Massachusetts Census address county match")
    registry = APP / "public/registry"
    requests = defaultdict(set)
    for state, numeric in numeric_by_postal.items():
        path = registry / "national" / (state + ".json")
        if path.exists():
            for row in load_json(path):
                if row[6] or row[9] or not re.fullmatch(r"\d{5}(?:[- ]?\d{4})?", row[5]):
                    continue
                if key := locality(row[4]):
                    requests[(numeric, key)].add(row[5][:5])
    ohio = load_json(registry / "state-ems/OH.json")["records"]
    ohio_requests = {locality(row["city"]) for row in ohio}
    massachusetts = load_json(registry / "state-ems/MA.json")["records"]
    for row in massachusetts:
        if row["stateCode"] != "MA" or not re.fullmatch(r"\d{5}", row["postalCode"]):
            continue
        if key := locality(row["city"]):
            requests[("25", key)].add(row["postalCode"])

    zip_counties = defaultdict(set)
    with zcta.open(encoding="utf-8-sig") as handle:
        for row in csv.DictReader(handle, delimiter="|"):
            if row["GEOID_ZCTA5_20"] and row["GEOID_COUNTY_20"] and int(row["AREALAND_PART"]) > 0:
                zip_counties[row["GEOID_ZCTA5_20"]].add(row["GEOID_COUNTY_20"])

    gnis_current = defaultdict(set)
    county_shapes = census_county_index(counties, set(numeric_by_postal.values()))
    with ZipFile(gnis) as archive, archive.open("Text/PopulatedPlaces_National.txt") as data:
        for row in csv.DictReader(io.TextIOWrapper(data, encoding="utf-8-sig"), delimiter="|"):
            state = row["state_numeric"]
            key = (state, locality(row["feature_name"]))
            if row["feature_class"] != "Populated Place" or (
                key not in requests and not (state == "39" and key[1] in ohio_requests)
            ):
                continue
            fips = state + row["county_numeric"]
            if not re.fullmatch(r"\d{5}", fips):
                continue
            if state == "09":
                point = Point(float(row["prim_long_dec"]), float(row["prim_lat_dec"]))
                ct, tree = county_shapes[state]
                gnis_current[key].update(ct[i][0] for i in tree.query(point, predicate="intersects"))
            else:
                gnis_current[key].add(fips)

    census_places = defaultdict(set)
    with shapefile.Reader(str(places)) as reader:
        for record in reader.iterShapeRecords():
            fields = record.record.as_dict()
            state = fields["STATEFP"]
            key = (state, locality(fields["NAME"]))
            if key not in requests and not (state == "39" and key[1] in ohio_requests):
                continue
            rows, tree = county_shapes[state]
            geography = make_valid(shape(record.shape.__geo_interface__))
            census_places[key].update(
                rows[i][0] for i in tree.query(geography, predicate="intersects")
                if geography.intersection(rows[i][1]).area > geography.area * 1e-8
            )

    # Compute ZIP-area overlap against the current Connecticut planning
    # regions. The 2020 ZIP-to-county table uses superseded Connecticut counties.
    ct_zips = {code for (state, _), codes in requests.items() if state == "09" for code in codes}
    ct_regions_by_zip = {}
    ct, ct_tree = county_shapes["09"]
    with shapefile.Reader(str(zip_shapes)) as reader:
        for record in reader.iterShapeRecords():
            zip5 = record.record.as_dict()["GEOID20"]
            if zip5 not in ct_zips:
                continue
            geography = make_valid(shape(record.shape.__geo_interface__))
            ct_regions_by_zip[zip5] = {
                ct[i][0] for i in ct_tree.query(geography, predicate="intersects")
                if geography.intersection(ct[i][1]).area > geography.area * 1e-8
            }

    postal_by_numeric = {code: postal for postal, code in numeric_by_postal.items()}
    zip_localities = {}
    for key, zips in sorted(requests.items()):
        state, name = key
        if state == "09":
            possible = gnis_current[key] | census_places[key]
            for zip5 in sorted(zips):
                matches = possible & ct_regions_by_zip.get(zip5, set())
                if len(matches) == 1 and (fips := next(iter(matches))) in fips_codes:
                    zip_localities[f"CT:{name}:{zip5}"] = fips
            continue
        for zip5 in sorted(zips):
            # Existing single-county ZIP assignments take precedence. Recover
            # only multi-county ZIP / locality intersections that are unique.
            if len(zip_counties[zip5]) <= 1:
                continue
            matches = (gnis_current[key] | census_places[key]) & zip_counties[zip5]
            if len(matches) == 1 and (fips := next(iter(matches))) in fips_codes:
                zip_localities[f"{postal_by_numeric[state]}:{name}:{zip5}"] = fips

    ohio_localities = {}
    for name in sorted(ohio_requests):
        key = ("39", name)
        # Missing Ohio ZIPs require a single GNIS county and no competing
        # Census place in another county.
        possible = gnis_current[key] | census_places[key]
        if gnis_current[key] and len(possible) == 1 and (fips := next(iter(possible))) in fips_codes:
            ohio_localities[name] = fips
    if len(zip_localities) < 500 or "columbus" in ohio_localities or len(ohio_localities) < 200:
        raise ValueError("Unexpected provider locality coverage")
    return {
        "sources": [{"url": SOURCES[p.name] + p.name, "sha256": digest(p)} for p in (gnis, zcta, places, counties, zip_shapes)],
        "zipLocalities": zip_localities,
        "ohioLocalities": ohio_localities,
        "massachusettsAddressEvidence": massachusetts_address_evidence,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source_dir", type=Path, help="directory containing the original federal archives")
    args = parser.parse_args()
    result = build(*(args.source_dir / name for name in SOURCES))
    output = APP / "build/data/provider-locality-counties.json.gz"
    payload = json.dumps(result, separators=(",", ":"), ensure_ascii=False).encode()
    output.write_bytes(gzip.compress(payload, mtime=0))
    print(f"{len(result['zipLocalities'])} ZIP/locality pairs and {len(result['ohioLocalities'])} Ohio localities")
