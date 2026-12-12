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
