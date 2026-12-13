"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Map as GLMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { chartNames } from "./map-labels";
import { mapBounds, webglSource } from "@/lib/map-geojson";
import { mapColor, type Datum, type Geometry, type Metric, type Shape } from "@/lib/map-values";

type Props = {
  geo: Geometry;
  context?: Geometry;
  label: string;
  data: Map<string, Datum>;
  metric: Metric;
  max: number;
  selected?: string;
  hovered?: string;
  compared?: string;
  camera?: string;
  restore: number;
  onCamera: (view: string) => void;
  focus?: Shape;
  onSelect: (code: string) => void;
  onHover: (code: string, x?:number, y?:number) => void;
  onReady: (ready: boolean) => void;
};

const cameraValue = (map: GLMap) => {
  const { lng, lat } = map.getCenter();
  return [lng, lat, map.getZoom()].map(n => n.toFixed(5)).join(",");
};

// SVG + the HTML list remain available until a real, styled WebGL frame loads.
export function MapLibreView({ geo, context, label, data, metric, max, selected, hovered, compared, camera, restore, onCamera, focus, onSelect, onHover, onReady }: Props) {
  const container = useRef<HTMLDivElement>(null);
  // GL style is destroyed by remove() before React runs the remaining cleanups.
  const attached = useRef<GLMap | null>(null);
  const [live, setLive] = useState<GLMap | null>(null);
  const framed = useRef(true);
  const colors = useRef(new Map<string,string>());
  const saveCamera = useEffectEvent(onCamera);
  const select = useEffectEvent(onSelect);
  const hover = useEffectEvent(onHover);
  const ready = useEffectEvent(onReady);
  const resize = useEffectEvent((instance: GLMap) => {
    if (!camera) instance.fitBounds(mapBounds(geo, focus?.box), { padding: 9, duration: 0 });
  });

  useEffect(() => {
    const element = container.current;
    if (!element || !("WebGL2RenderingContext" in window)) return;
    let map: GLMap | undefined;
    let stopped = false;
    function dispose() {
      if (stopped) return;
      stopped = true;
      colors.current.clear();
      framed.current = true;
      attached.current = null;
      setLive(null);
      map?.remove();
      ready(false);
    }
    async function init() {
      const probe = document.createElement("canvas").getContext("webgl2");
      if (!probe) return;
      probe.getExtension("WEBGL_lose_context")?.loseContext();
      const { Map, NavigationControl, ScaleControl } = await import("maplibre-gl");
      if (stopped || !element) return;
      const instance = new Map({
        container: element, bounds: mapBounds(geo), fitBoundsOptions: { padding: 9 },
        attributionControl: false, renderWorldCopies: false, maxZoom: 14, dragRotate: false,
        touchPitch: false, pitchWithRotate: false, scrollZoom: false, doubleClickZoom: false,
        locale: { "NavigationControl.ZoomIn": "Acercar", "NavigationControl.ZoomOut": "Alejar",
          "Map.Title": "Mapa de contratación", "Map.KeyboardHelp": "Usa las flechas para desplazar el mapa." },
        style: {
          version: 8,
          sources: { dane: { type: "geojson", data: webglSource(geo), tolerance: 0.15 },
            ...(context ? { country:{type:"geojson" as const,data:webglSource(context), tolerance:0.3} } : {}) },
          layers: [
            { id: "fondo", type: "background", paint: { "background-color": "#e6f1f2" } },
            ...(context ? [
              { id:"vecinos",type:"fill" as const, source:"country",paint:{"fill-color":"#f6f6ee"} },
              { id:"limites",type:"line" as const, source:"country",paint:{"line-color":"#becbc4","line-width":1,"line-dasharray":[3,3]} },
            ] : []),
            { id: "areas", type: "fill", source: "dane", paint: {
              "fill-color": ["coalesce", ["feature-state", "color"], "#d8deda"] } },
            { id: "bordes", type: "line", source: "dane", paint: {
              "line-color": ["case", ["boolean", ["feature-state", "selected"], false], "#102e2a",
                ["boolean", ["feature-state", "compared"], false], "#335cb2",
                ["boolean", ["feature-state", "hovered"], false], "#996519", "#ffffff"],
              "line-width": ["case", ["boolean", ["feature-state", "selected"], false], 2.8,
                ["boolean", ["feature-state", "compared"], false], 2.6,
                ["boolean", ["feature-state", "hovered"], false], 1.8, 0.9] } },
          ],
        },
      });
      map = instance;
      instance.touchZoomRotate.disableRotation();
      instance.addControl(new NavigationControl({ showCompass: false }), "top-right");
      instance.addControl(new ScaleControl({unit:"metric",maxWidth:84}),"bottom-right");
      instance.on("error", dispose);
      instance.on("webglcontextlost", dispose);
      instance.on("click", "areas", e => {
        const code = e.features?.[0]?.properties.code;
        if (code) select(code);
      });
      let last = "";
      function clearHover() {
        if (!last) return;
        last = "";
        instance.getCanvas().style.cursor = "";
        hover("");
      }
      instance.on("mousemove", "areas", e => {
        const code = e.features?.[0]?.properties.code ?? "";
        if (last === code || instance.isMoving()) return;
        last = code;
        instance.getCanvas().style.cursor = "pointer";
        hover(code, e.point.x, e.point.y);
      });
      instance.on("mouseleave", "areas", clearHover);
      instance.on("movestart", clearHover);
      instance.on("moveend", e => {
        if (stopped || attached.current !== instance || !e.originalEvent) return;
        saveCamera(cameraValue(instance));
      });
      // MapLibre already observes and throttles element resize events.
      instance.on("resize", () => { if (!stopped) resize(instance); });
      instance.once("load", () => {
        if (stopped) return;
        attached.current = instance;
        setLive(instance);
      });
    }
    init().catch(dispose);
    return dispose;
  }, [geo,context]);

  useEffect(() => {
    if (!live || attached.current !== live) return;
    return chartNames(live,geo,context,selected,compared);
  }, [live,geo,context,selected,compared]);

  useEffect(() => {
    if (!live || attached.current !== live) return;
    for (const shape of geo.features) {
      const color = mapColor(data.get(shape.code)?.[metric], max);
      if (colors.current.get(shape.code) === color) continue;
      live.setFeatureState({ source: "dane", id: Number(shape.code) }, {color});
      colors.current.set(shape.code,color);
    }
    ready(true);
  }, [live, data, geo, metric, max]);

  useEffect(() => {
    if (!live || attached.current !== live || !selected) return;
    const id = {source:"dane",id:Number(selected)};
    live.setFeatureState(id,{selected:true});
    return () => {if(attached.current===live) live.setFeatureState(id,{selected:false});};
  }, [live,selected]);

  useEffect(() => {
    if (!live || attached.current !== live || !hovered) return;
    const id = {source:"dane",id:Number(hovered)};
    live.setFeatureState(id,{hovered:true});
    return () => {if(attached.current===live) live.setFeatureState(id,{hovered:false});};
  }, [live,hovered]);

  useEffect(() => {
    if (!live || attached.current !== live || !compared) return;
    const id = {source:"dane",id:Number(compared)};
    live.setFeatureState(id,{compared:true});
    return () => {if(attached.current===live) live.setFeatureState(id,{compared:false});};
  }, [live,compared]);

  useEffect(() => {
    if (!live || attached.current !== live) return;
    // Constructor bounds cover the default frame. URL updates from a local
    // pan are already reflected on the canvas, unlike back/forward navigation.
    if (framed.current) {
      framed.current = false;
      if (!camera && !focus) return;
    }
    if (camera) {
      if (cameraValue(live) === camera) return;
      const [lng, lat, zoom] = camera.split(",").map(Number);
      live.jumpTo({ center:[lng, lat], zoom });
    } else {
      live.fitBounds(mapBounds(geo, focus?.box), { padding: 14, duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 300, linear: true });
    }
  }, [live, geo, focus, camera, restore]);

  return <div ref={container} aria-label={label} style={{ position: "absolute", inset: 0 }} />;
}
