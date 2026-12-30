import type { RequestParameters, StyleSpecification } from "maplibre-gl";

export const MAPLIBRE_WORKER_URL = "/maplibre/maplibre-gl-worker.js";

/**
 * Ensures every request to CARTO basemap hosts (tiles, glyphs, sprites, style)
 * carries the configured API key query parameter.
 */
export function createCartoTransformRequest(apiKey?: string) {
  const trimmed = (apiKey || "").trim();
  return (url: string): RequestParameters => {
    if (!trimmed) return { url };
    try {
      const parsed = new URL(url);
      if (parsed.hostname.endsWith("cartocdn.com") && !parsed.searchParams.has("key")) {
        parsed.searchParams.set("key", trimmed);
        return { url: parsed.toString() };
      }
    } catch {
      // Leave non-absolute URLs untouched
    }
    return { url };
  };
}

/**
 * Builds a MapLibre GL style input from either a style.json URL or a raw
 * MVT/PBF vector tile template URL.
 */
export function buildMapLibreStyle(
  url: string,
  vectorKind: "style" | "mvt" | undefined,
  tone: "Standard" | "Dark" | "Light" | "Terrain" = "Light"
): string | StyleSpecification {
  if (vectorKind !== "mvt") {
    return url;
  }

  const isDark = tone === "Dark";
  const bg = isDark ? "#0f172a" : "#f8fafc";
  const water = isDark ? "#1e293b" : "#bae6fd";
  const park = isDark ? "#132a1c" : "#dcfce7";
  const building = isDark ? "#1e293b" : "#e2e8f0";
  const roadMinor = isDark ? "#334155" : "#cbd5e1";
  const roadMajor = isDark ? "#475569" : "#94a3b8";

  return {
    version: 8,
    sources: {
      vector_source: {
        type: "vector",
        tiles: [url],
        minzoom: 0,
        maxzoom: 16,
      },
    },
    layers: [
      {
        id: "background",
        type: "background",
        paint: { "background-color": bg },
      },
      {
        id: "water",
        type: "fill",
        source: "vector_source",
        "source-layer": "water",
        paint: { "fill-color": water },
      },
      {
        id: "park",
        type: "fill",
        source: "vector_source",
        "source-layer": "park",
        paint: { "fill-color": park, "fill-opacity": 0.7 },
      },
      {
        id: "building",
        type: "fill",
        source: "vector_source",
        "source-layer": "building",
        paint: { "fill-color": building, "fill-opacity": 0.8 },
      },
      {
        id: "transportation-minor",
        type: "line",
        source: "vector_source",
        "source-layer": "transportation",
        paint: { "line-color": roadMinor, "line-width": 1 },
      },
      {
        id: "transportation-major",
        type: "line",
        source: "vector_source",
        "source-layer": "transportation",
        filter: [
          "in",
          ["get", "class"],
          ["literal", ["motorway", "trunk", "primary", "secondary"]],
        ],
        paint: { "line-color": roadMajor, "line-width": 2 },
      },
    ],
  };
}
