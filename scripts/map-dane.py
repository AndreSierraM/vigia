"""Rebuild the offline map: python3 scripts/map-dane.py (stdlib + curl).

DANE MGN DIVIPOLA 2025; source and CC BY 4.0 in docs/MAPA.md.
ArcGIS FeatureServer returns polygon rings. MapServer (same IDs) can omit geometry.
We request simplified rings in EPSG:4326, then use a fixed equidistant projection
suited to a visual locator near the equator, NOT for legal or area calculations.
"""
import collections
import gzip
import json
from pathlib import Path
import subprocess
from urllib.parse import urlencode

URL = "https://geoportal.dane.gov.co/mparcgis/rest/services/Divipola/Serv_DIVIPOLA_MGN_2025/FeatureServer"
ROOT = Path(__file__).resolve().parents[1] / "public" / "territorios"
ROOT.mkdir(parents=True, exist_ok=True)


def load(layer, where, offset):
    fields = "MPIO_CDPMP,MPIO_CNMBRE" if layer == 317 else "DPTO_CCDGO,DPTO_CNMBRE"
    params = urlencode(dict(where=where, outFields=fields, returnGeometry="true", outSR=4326,
                            maxAllowableOffset=offset, geometryPrecision=5, f="json"))
    data = json.loads(subprocess.check_output(["curl", "-fsSL", "--retry", "2", "--max-time", "100",
                                              f"{URL}/{layer}/query?{params}"]))
    if data.get("error") or data.get("exceededTransferLimit") or not data.get("features"):
        raise ValueError(f"Layer {layer}: incomplete ArcGIS data")
    result = {}
    for row in data["features"]:
        code, name = (row["attributes"][k] for k in fields.split(","))
        rings = row.get("geometry", {}).get("rings", [])
        if not rings or not code.isnumeric() or code in result:
            raise ValueError(f"Missing/duplicate DANE geometry {code}")
        result[code] = (name, rings)
    return result


def render(group):
    # Shared coordinate grid within each view; retain islands and flag holes for review.
    points = [p for _, rings in group.values() for ring in rings for p in ring]
    xmin, xmax = min(p[0] for p in points), max(p[0] for p in points)
    ymin, ymax = min(p[1] for p in points), max(p[1] for p in points)
    scale = 20000 / max(xmax - xmin, ymax - ymin)

    def project(point):
        return round((point[0] - xmin) * scale), round((ymax - point[1]) * scale)

    items = []
    for code, (label, rings) in sorted(group.items()):
        path, coords = [], []
        for ring in rings:
            ps = [project(p) for p in ring]
            if ps[0] == ps[-1]:
                ps.pop()
            if len(set(ps)) < 3:
                continue
            if sum(x*b - a*y for (x,y), (a,b) in zip(ps, ps[1:] + ps[:1])) <= 0:
                raise ValueError(f"Review hole or degenerate ring for {code} before publishing")
            coords.extend(ps)
            x, y = ps[0]
            path.append(f"M{x} {y}l")
            for a, b in ps[1:]:
                dx, dy = a - x, b - y
                path.append(f"{dx} {dy} ")
                x, y = a, b
            path.append("Z")
        if not coords:
            raise ValueError(f"Degenerate geometry {code}")
        xs, ys = zip(*coords)
        items.append(dict(code=code, name=label, d="".join(path),
                          box=[min(xs), min(ys), max(xs)-min(xs), max(ys)-min(ys)]))
    return dict(frame=[xmin, ymax, scale], box=[0, 0, round((xmax-xmin)*scale), round((ymax-ymin)*scale)], features=items)


def write(code, group):
    content = json.dumps(render(group), ensure_ascii=False, separators=(",", ":")).encode()
    (ROOT / f"{code}.json").write_bytes(content)
    print(code, len(group), len(content), len(gzip.compress(content)), flush=True)


if __name__ == "__main__":
    departments = load(319, "DPTO_CCDGO IS NOT NULL", 0.008)
    municipalities = load(317, "DPTO_CCDGO IS NOT NULL", 0.0025)
    # Do not allow country-scale simplification to remove islands.
    departments.update(load(319, "DPTO_CCDGO='88'", 0.0001))
    municipalities.update(load(317, "DPTO_CCDGO='88'", 0.0001))
    if len(departments) != 33 or len(municipalities) != 1122:
        raise ValueError("Check DIVIPOLA edition and feature counts")
    groups = collections.defaultdict(dict)
    for code, value in municipalities.items():
        if len(code) != 5 or code[:2] not in departments:
            raise ValueError(f"Unmatched municipality {code}")
        groups[code[:2]][code] = value
    if set(groups) != set(departments) or not {"88001", "88564"} <= municipalities.keys():
        raise ValueError("Missing departmental or insular geometry")
    write("co", departments)
    for code, group in sorted(groups.items()):
        write(code, group)

    # Server-side index for viewport filtering, without decoding SVG at runtime.
    index = {}
    for code, (name, rings) in sorted({**departments, **municipalities}.items()):
        points = [p for ring in rings for p in ring]
        xs, ys = zip(*points)
        index[code] = [name, min(xs), min(ys), max(xs), max(ys)]
    (ROOT.parents[1] / "src/lib/map-index.json").write_text(
        json.dumps(index, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
