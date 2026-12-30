"use client";

import React, { useEffect, useRef } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { buildMapLibreStyle, createCartoTransformRequest, MAPLIBRE_WORKER_URL } from "@/lib/geo/vectorMapHelper";

interface VectorMapPreviewProps {
  url: string;
  vectorKind?: "style" | "mvt";
  tone: "Standard" | "Dark" | "Light" | "Terrain";
  zoom?: number;
  apiKey?: string;
}

export default function VectorMapPreview({
  url,
  vectorKind,
  tone,
  zoom = 12.5,
  apiKey,
}: VectorMapPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapRef = useRef<any>(null);
  const zoomRef = useRef<number>(zoom);

  useEffect(() => {
    if (!containerRef.current) return;
    let isCancelled = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let mapInstance: any = null;

    import("maplibre-gl").then((maplibregl) => {
      if (isCancelled || !containerRef.current) return;
      maplibregl.setWorkerUrl(MAPLIBRE_WORKER_URL);
      const map = new maplibregl.Map({
        container: containerRef.current,
        style: buildMapLibreStyle(url, vectorKind, tone),
        center: [-79.9959, 40.4406],
        zoom: zoomRef.current,
        interactive: false,
        transformRequest: createCartoTransformRequest(apiKey),
      });
      map.on("error", (e) => {
        console.warn("MapLibre preview error:", e?.error?.message || e);
      });
      map.on("load", () => {
        if (!isCancelled) map.resize();
      });
      mapInstance = map;
      mapRef.current = map;
      setTimeout(() => {
        if (!isCancelled && mapInstance) mapInstance.resize();
      }, 150);
    });

    return () => {
      isCancelled = true;
      if (mapInstance) {
        mapInstance.remove();
        mapInstance = null;
        mapRef.current = null;
      }
    };
  }, [url, vectorKind, tone, apiKey]);

  useEffect(() => {
    zoomRef.current = zoom;
    if (mapRef.current && typeof mapRef.current.setZoom === "function") {
      mapRef.current.setZoom(zoom);
    }
  }, [zoom]);

  return <div ref={containerRef} className="w-full h-full" />;
}
