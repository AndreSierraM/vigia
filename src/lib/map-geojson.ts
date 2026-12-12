import type { Geometry } from "./map-values";

type Point = [number, number];

// One local integer grid shared by SVG and WebGL. MapServer geometry is not
// needed at runtime. The generator rejects new holes rather than filling them.
function lonLat([west, north, scale]: number[], x: number, y: number): Point {
  return [west + x / scale, north - y / scale];
}

export function mapBounds(geo: Geometry, [x, y, w, h] = geo.box): [Point, Point] {
  return [lonLat(geo.frame, x, y + h), lonLat(geo.frame, x + w, y)];
}

export function toGeoJSON(geo: Geometry) {
  return {
    type: "FeatureCollection" as const,
    features: geo.features.map(f => ({
      type: "Feature" as const,
      id: Number(f.code),
      properties: { code: f.code, name: f.name },
      geometry: {
        type: "MultiPolygon" as const,
        coordinates: f.d.slice(1, -1).split("ZM").map(path => {
          const [origin, lines] = path.split("l");
          let [x, y] = origin.split(" ").map(Number);
          const points = [lonLat(geo.frame, x, y)];
          const steps = lines.trim().split(" ").map(Number);
          for (let i = 0; i < steps.length; i += 2) {
            x += steps[i]; y += steps[i + 1];
            points.push(lonLat(geo.frame, x, y));
          }
          points.push(points[0]);
          return [points.reverse()]; // exterior rings: RFC 7946 counterclockwise
        }),
      },
    })),
  };
}

// Only a WebGL client needs decoded polygons. Back/forward can revisit the same
// immutable file; allow it to be collected when the viewer drops the geometry.
const decoded = new WeakMap<Geometry, ReturnType<typeof toGeoJSON>>();
export function webglSource(geo: Geometry) {
  let source = decoded.get(geo);
  if (!source) {
    source = toGeoJSON(geo);
    decoded.set(geo, source);
  }
  return source;
}

// The SVGs share an affine lon/lat grid, but each file has its own origin
// and resolution. Reproject the country under the active department.
export function contextFrame(geo: Geometry, base: Geometry) {
  const [west, north, scale] = geo.frame;
  const [left, top, unit] = base.frame;
  return [scale / unit, (left - west) * scale, (north - top) * scale] as const;
}

// A label is not a location of execution. Find a span inside the largest
// mainland or island polygon instead of placing a name at a bbox midpoint,
// which can fall well outside a concave boundary.
type Ring = Point[];
export function labelPoint(rings: Ring[]): Point | undefined {
  let widest = 0;
  let point: Point | undefined;
  for (const ring of rings) {
    let north = -90, south = 90;
    for (const [,lat] of ring) { north = Math.max(north,lat); south = Math.min(south,lat); }
    for (const fraction of [0.5, 0.35, 0.65, 0.2, 0.8]) {
      const y = south + (north-south)*fraction;
      const xs: number[] = [];
      for (let i=1; i<ring.length; i++) {
        const [x1,y1] = ring[i-1], [x2,y2] = ring[i];
        if ((y1 > y) !== (y2 > y)) xs.push(x1 + (x2-x1)*(y-y1)/(y2-y1));
      }
      xs.sort((a,b) => a-b);
      for (let i=1; i<xs.length; i+=2) {
        const width = (xs[i]-xs[i-1]) * (1 - Math.abs(fraction-0.5));
        if (width > widest) { widest = width; point = [(xs[i-1]+xs[i])/2,y]; }
      }
    }
  }
  return point;
}
