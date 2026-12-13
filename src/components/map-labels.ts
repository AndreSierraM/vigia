import type { Map as GLMap } from "maplibre-gl";
import { place } from "@/lib/format";
import { labelPoint, webglSource } from "@/lib/map-geojson";
import type { Geometry } from "@/lib/map-values";

type Name = { code: string; name: string; at:[number,number]; span:number };
const cache = new WeakMap<Geometry, Name[]>();
function names(geo: Geometry) {
  const stored = cache.get(geo);
  if (stored) return stored;
  const candidates: Name[] = [];
  webglSource(geo).features.forEach((f,i) => {
    const at = labelPoint(f.geometry.coordinates.map(([outer])=>outer));
    if (!at) return;
    const {code,name} = f.properties;
    candidates.push({code,name:place(name),at,span:geo.features[i].box[2]/geo.frame[2]});
  });
  candidates.sort((a,b)=>b.span-a.span);
  cache.set(geo,candidates);
  return candidates;
}

// System lettering, not remote glyphs or tiles. The map keeps all pointer and
// keyboard events; labels have no data binding and are laid out only at rest.
export function chartNames(map: GLMap, geo: Geometry, context?: Geometry, selected?: string, compared?: string) {
  const overlay = document.createElement("div");
  overlay.className = "atlas-names";
  overlay.setAttribute("aria-hidden","true");
  map.getContainer().append(overlay);
  const candidates = names(geo);
  const main = candidates.find(t=>t.code===selected);
  const other = candidates.find(t=>t.code===compared);
  const department = geo.features[0]?.code.slice(0,2);
  const all = [main,other,...candidates,...(context ? names(context).filter(t=>t.code!==department) : [])];
  function hide() { overlay.hidden = true; }
  function draw() {
    const {clientWidth:width,clientHeight:height} = map.getContainer();
    const inlineLegend = window.matchMedia("(min-width:800px)").matches;
    const layout: number[][] = [];
    const staged = document.createDocumentFragment();
    const seen = new Set<string>();
    for (const item of all) {
      if (!item || seen.has(item.code)) continue;
      seen.add(item.code);
      const emphasis = item===main || item===other;
      const contextual = context && item.code.length===2;
      const {x,y} = map.project(item.at);
      const half = Math.ceil(item.name.length*(emphasis?4.1:3.3))+6;
      if (x-half < 5 || x+half > width-5 || y<18 || y>height-26) continue;
      if (x-half < 204 && y<64 || x+half>width-60 && y<105 ||
          inlineLegend && x-half<170 && y>height-157) continue;
      if (context && inlineLegend && x+half > width-112 && y > height-160) continue;
      if (!emphasis && item.span/360*512*2**map.getZoom() < half*1.1) continue;
      if (layout.some(([cx,cy,w])=>Math.abs(cx-x)<w+half+9 && Math.abs(cy-y)<26)) continue;
      layout.push([x,y,half]);
      const label = document.createElement("span");
      label.textContent = item.name;
      label.className = item===main ? "atlas-current" : item===other ? "atlas-compare" : contextual ? "atlas-near" : "";
      label.style.left = Math.round(x)+"px";
      label.style.top = Math.round(y)+"px";
      staged.append(label);
    }
    overlay.replaceChildren(staged);
    overlay.hidden = false;
  }
  draw();
  map.on("movestart",hide);
  map.on("moveend",draw);
  return () => {
    map.off("movestart",hide);
    map.off("moveend",draw);
    overlay.remove();
  };
}
