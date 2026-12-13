"""Build the Ohio locality crosswalk from matching 2024 Census cartographic boundary editions.

Pass the Census cb_2024_us_county_500k.zip and cb_2024_us_place_500k.zip
archives, in that order. Requires pyshp and shapely.
"""
import argparse
from collections import defaultdict
import hashlib
import json
from pathlib import Path

import shapefile
from shapely import make_valid
from shapely.geometry import shape
from shapely.strtree import STRtree

ROOT = Path(__file__).resolve().parents[2]
SOURCE = "https://www2.census.gov/geo/tiger/GENZ2024/shp/"


def ohio_rows(filename):
    with shapefile.Reader(str(filename)) as reader:
        for record in reader.iterShapeRecords():
            fields = record.record.as_dict()
            if fields["STATEFP"] == "39":
                yield fields, make_valid(shape(record.shape.__geo_interface__))


def build(counties_file, places_file):
    counties = sorted(ohio_rows(counties_file), key=lambda row: row[0]["GEOID"])
    if len(counties) != 88:
        raise ValueError("Expected all 88 Ohio counties")
    tree = STRtree([geometry for _, geometry in counties])
    places = defaultdict(set)
    for fields, geometry in ohio_rows(places_file):
        if geometry.is_empty or geometry.area == 0:
            continue
        # Ignore shared edges and only tolerate floating-point slivers.
        hits = [
            counties[index][0]["GEOID"]
            for index in tree.query(geometry, predicate="intersects")
            if geometry.intersection(counties[index][1]).area > geometry.area * 1e-8
        ]
        name = fields["NAME"].strip().lower()
        places[name].update(hits or [""])
    unique = {
        name: next(iter(fips)) for name, fips in sorted(places.items()) if len(fips) == 1 and "" not in fips
    }
    if not 900 < len(unique) < 1500 or unique.get("peebles") != "39001" or "columbus" in unique:
        raise ValueError("Unexpected Census place-to-county intersections")
    return {
        "sources": [
            {"url": SOURCE + p.name, "sha256": hashlib.file_digest(p.open("rb"), "sha256").hexdigest()}
            for p in (counties_file, places_file)
        ],
        "places": unique,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("counties", type=Path)
    parser.add_argument("places", type=Path)
    args = parser.parse_args()
    if args.counties.name != "cb_2024_us_county_500k.zip" or args.places.name != "cb_2024_us_place_500k.zip":
        parser.error("Use the original 2024 Census archive filenames")
    result = build(args.counties, args.places)
    out = ROOT / "artifacts/ems-territory-intelligence/build/data/ohio-place-counties.json"
    out.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"{len(result['places'])} Ohio places within one county")
