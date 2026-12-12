"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import type { Map as GLMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { mapBounds, toGeoJSON } from "@/lib/map-geojson";
import { mapColor, type Datum, type Geometry, type Metric, type Shape } from "@/lib/map-values";

type Props = {
  geo: Geometry;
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
  onSelect: (shape: Shape) => void;
  onHover: (code: string, x?:number, y?:number) => void;
  onReady: (ready: boolean) => void;
};

// SVG + the HTML list remain available until a real, styled WebGL frame loads.
export function MapLibreView({ geo, label, data, metric, max, selected, hovered, compared, camera, restore, onCamera, focus, onSelect, onHover, onReady }: Props) {
  const container = useRef<HTMLDivElement>(null);
  // GL style is destroyed by remove() before React runs the remaining cleanups.
  const attached = useRef<GLMap | null>(null);
  const [live, setLive] = useState<GLMap | null>(null);
  const geojson = useMemo(() => toGeoJSON(geo), [geo]);
  const shapes = useMemo(() => new Map(geo.features.map(s => [s.code, s])), [geo]);
  const saveCamera = useEffectEvent(onCamera);
  const select = useEffectEvent(onSelect);
  const hover = useEffectEvent(onHover);
  const ready = useEffectEvent(onReady);
  const resize = useEffectEvent((instance: import("maplibre-gl").Map) => {
    instance.resize();
    if (!camera) instance.fitBounds(mapBounds(geo, focus?.box), { padding: 9, duration: 0 });
  });

  useEffect(() => {
    const element = container.current;
    if (!element || !("WebGL2RenderingContext" in window)) return;
    let map: GLMap | undefined;
    let observer: ResizeObserver | undefined;
    let stopped = false;
    function dispose() {
      if (stopped) return;
      stopped = true;
      observer?.disconnect();
      attached.current = null;
      setLive(null);
      map?.remove();
      ready(false);
    }
    async function init() {
      const probe = document.createElement("canvas").getContext("webgl2");
      if (!probe) return;
      probe.getExtension("WEBGL_lose_context")?.loseContext();
      const { Map, NavigationControl } = await import("maplibre-gl");
      if (stopped || !element) return;
      const instance = new Map({
        container: element, bounds: mapBounds(geo), fitBoundsOptions: { padding: 9 },
        attributionControl: false, renderWorldCopies: false, maxZoom: 14, dragRotate: false,
        touchPitch: false, pitchWithRotate: false, scrollZoom: false, doubleClickZoom: false,
        locale: { "NavigationControl.ZoomIn": "Acercar", "NavigationControl.ZoomOut": "Alejar",
          "Map.Title": "Mapa de contratación", "Map.KeyboardHelp": "Usa las flechas para desplazar el mapa." },
        style: {
          version: 8,
          sources: { dane: { type: "geojson", data: geojson, tolerance: 0.15 } },
          layers: [
            { id: "fondo", type: "background", paint: { "background-color": "#edf3f3" } },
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
      instance.on("error", dispose);
      instance.on("webglcontextlost", dispose);
      instance.on("click", "areas", e => {
        const shape = shapes.get(e.features?.[0]?.properties.code);
        if (shape) select(shape);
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
        const { lng, lat } = instance.getCenter();
        saveCamera([lng, lat, instance.getZoom()].map(n => n.toFixed(5)).join(","));
      });
      instance.once("load", () => {
        if (stopped) return;
        observer = new ResizeObserver(() => { if (!stopped) resize(instance); });
        observer.observe(element);
        attached.current = instance;
        setLive(instance);
      });
    }
    init().catch(dispose);
    return dispose;
  }, [geo, geojson, shapes]);

  useEffect(() => {
    if (!live || attached.current !== live) return;
    for (const shape of geo.features) {
      live.setFeatureState({ source: "dane", id: Number(shape.code) },
        { color: mapColor(data.get(shape.code)?.[metric], max) });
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
    if (camera) {
      const [lng, lat, zoom] = camera.split(",").map(Number);
      live.jumpTo({ center:[lng, lat], zoom });
    } else {
      live.fitBounds(mapBounds(geo, focus?.box), { padding: 9, duration: 0 });
    }
  }, [live, geo, focus, camera, restore]);

  return <div ref={container} aria-label={label} style={{ position: "absolute", inset: 0 }} />;
}
