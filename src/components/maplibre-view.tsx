"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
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
  highlighted?: string;
  focus?: Shape;
  onSelect: (shape: Shape) => void;
  onHover: (code: string) => void;
  onReady: (ready: boolean) => void;
};

// SVG + the HTML list remain available until a real, styled WebGL frame loads.
export function MapLibreView({ geo, label, data, metric, max, highlighted, focus, onSelect, onHover, onReady }: Props) {
  const container = useRef<HTMLDivElement>(null);
  // GL style is destroyed by remove() before React runs the remaining cleanups.
  const attached = useRef<GLMap | null>(null);
  const [live, setLive] = useState<GLMap | null>(null);
  const select = useEffectEvent(onSelect);
  const hover = useEffectEvent(onHover);
  const ready = useEffectEvent(onReady);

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
        container: element, bounds: mapBounds(geo), fitBoundsOptions: { padding: 20 },
        attributionControl: false, renderWorldCopies: false, maxZoom: 14, dragRotate: false,
        touchPitch: false, pitchWithRotate: false, scrollZoom: false, doubleClickZoom: false,
        locale: { "NavigationControl.ZoomIn": "Acercar", "NavigationControl.ZoomOut": "Alejar",
          "Map.Title": "Mapa de contratación", "Map.KeyboardHelp": "Usa las flechas para desplazar el mapa." },
        style: {
          version: 8,
          sources: { dane: { type: "geojson", data: toGeoJSON(geo), tolerance: 0.15 } },
          layers: [
            { id: "fondo", type: "background", paint: { "background-color": "#f1f5ef" } },
            { id: "areas", type: "fill", source: "dane", paint: {
              "fill-color": ["coalesce", ["feature-state", "color"], "#d8deda"] } },
            { id: "bordes", type: "line", source: "dane", paint: {
              "line-color": ["case", ["boolean", ["feature-state", "active"], false], "#b9570e", "#ffffff"],
              "line-width": ["case", ["boolean", ["feature-state", "active"], false], 2.6, 0.85] } },
          ],
        },
      });
      map = instance;
      instance.touchZoomRotate.disableRotation();
      instance.addControl(new NavigationControl({ showCompass: false }), "top-right");
      instance.on("error", dispose);
      instance.on("webglcontextlost", dispose);
      instance.on("click", "areas", e => {
        const shape = geo.features.find(f => f.code === e.features?.[0]?.properties.code);
        if (shape) select(shape);
      });
      instance.on("mousemove", "areas", e => {
        instance.getCanvas().style.cursor = "pointer";
        hover(e.features?.[0]?.properties.code ?? "");
      });
      instance.on("mouseleave", "areas", () => { instance.getCanvas().style.cursor = ""; hover(""); });
      instance.once("load", () => {
        if (stopped) return;
        observer = new ResizeObserver(() => { if (!stopped) instance.resize(); });
        observer.observe(element);
        attached.current = instance;
        setLive(instance);
      });
    }
    init().catch(dispose);
    return dispose;
  }, [geo]);

  useEffect(() => {
    if (!live || attached.current !== live) return;
    for (const shape of geo.features) {
      live.setFeatureState({ source: "dane", id: Number(shape.code) },
        { color: mapColor(data.get(shape.code)?.[metric], max) });
    }
    ready(true);
  }, [live, data, geo, metric, max]);

  useEffect(() => {
    if (!live || attached.current !== live || !highlighted) return;
    const id = { source: "dane", id: Number(highlighted) };
    live.setFeatureState(id, { active: true });
    return () => { if (attached.current === live) live.setFeatureState(id, { active: false }); };
  }, [live, highlighted]);

  useEffect(() => {
    if (!live || attached.current !== live) return;
    live.fitBounds(mapBounds(geo, focus?.box), { padding: 20, duration: 0 });
  }, [live, geo, focus]);

  return <div ref={container} aria-label={label} style={{ position: "absolute", inset: 0 }} />;
}
