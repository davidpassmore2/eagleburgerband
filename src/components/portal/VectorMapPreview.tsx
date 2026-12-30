"use client";

import React, { useEffect, useRef } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { buildMapLibreStyle } from "@/lib/geo/vectorMapHelper";

interface VectorMapPreviewProps {
  url: string;
  vectorKind?: "style" | "mvt";
  tone: "Standard" | "Dark" | "Light" | "Terrain";
}

export default function VectorMapPreview({
  url,
  vectorKind,
  tone,
}: VectorMapPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    let isCancelled = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let mapInstance: any = null;

    import("maplibre-gl").then((maplibregl) => {
      if (isCancelled || !containerRef.current) return;
      const map = new maplibregl.Map({
        container: containerRef.current,
        style: buildMapLibreStyle(url, vectorKind, tone),
        center: [-79.9959, 40.4406],
        zoom: 12.5,
        interactive: false,
      });
      mapInstance = map;
      setTimeout(() => {
        if (!isCancelled && mapInstance) mapInstance.resize();
      }, 150);
    });

    return () => {
      isCancelled = true;
      if (mapInstance) {
        mapInstance.remove();
        mapInstance = null;
      }
    };
  }, [url, vectorKind, tone]);

  return <div ref={containerRef} className="w-full h-full" />;
}
