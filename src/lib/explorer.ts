import { toSearch, type Filters } from "./filters";
import { metrics } from "./map-values";

export function publicId(id: string) {
  return typeof id === "string" && /^(?:secop_ii:CO1\.PCCNTR\.\d{1,18}|secop_i:\d{2}-\d{1,3}-\d{1,16}(?:-\d{1,16})?|SIM-\d{1,6})$/i.test(id);
}

// Only these URL fields are carried across navigations. Never replay raw query
// strings: unknown fields, ad-hoc searches and credentials do not belong here.
export function mapParams(input: URLSearchParams) {
  const result = new URLSearchParams();
  const get = (field: string) => input.getAll(field).length === 1 ? input.get(field)! : "";
  const layer = get("capa");
  const department = get("mapa");
  const city = get("divipola");
  const compare = get("comparar");
  if (layer !== "4w" && Object.hasOwn(metrics, layer)) result.set("capa", layer);
  if (/^(co|\d{2})$/.test(department)) result.set("mapa", department);
  if (/^\d{5}$/.test(city) && (!department || city.startsWith(department))) result.set("divipola", city);
  if (/^\d{2}(?:\d{3})?$/.test(compare)) result.set("comparar", compare);
  if (get("encuadre") === "1") result.set("encuadre","1");
  const view = get("vista");
  if (/^-?\d{1,3}(?:\.\d{1,5})?,-?\d{1,2}(?:\.\d{1,5})?,\d{1,2}(?:\.\d{1,5})?$/.test(view)) {
    const [lon, lat, zoom] = view.split(",").map(Number);
    if (Math.abs(lon) <= 180 && Math.abs(lat) <= 90 && zoom <= 24) result.set("vista", view);
  }
  return result;
}

export function explorerHref(filters: Filters, from: URLSearchParams, id = "", municipalityChanged = false) {
  const search = new URLSearchParams(toSearch(filters));
  const map = mapParams(from);
  if (municipalityChanged) {
    for (const field of ["divipola","comparar","encuadre","vista"]) map.delete(field);
    if (filters.municipality) map.set("mapa", "27");
  }
  map.forEach((value,name) => search.set(name,value));
  if (publicId(id)) search.set("id",id);
  return search.size ? "/?" + search.toString() : "/";
}

export type WorkspaceView = "mapa" | "expedientes" | "metodo";

export function workspaceView(params: URLSearchParams): WorkspaceView {
  const [panel, ...others] = params.getAll("panel");
  if (!others.length && (panel === "mapa" || panel === "expedientes" || panel === "metodo")) return panel;
  const legacy = params.getAll("vista");
  if (params.has("id") || (legacy.length === 1 && legacy[0] === "expedientes")) return "expedientes";
  return "mapa";
}

export function workspaceHref(path: string, view: WorkspaceView, fragment = "") {
  const url = new URL(path,"https://local.invalid");
  if (view === "mapa") url.searchParams.delete("panel");
  else url.searchParams.set("panel",view);
  if (view !== "expedientes") url.searchParams.delete("id");
  url.hash = fragment;
  return url.pathname + url.search + url.hash;
}
