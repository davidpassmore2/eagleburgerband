import { z } from "zod";

export const PortalColorSchemeIdSchema = z.string().default("eagleburger-gold");
export type PortalColorSchemeId = string;

export const PortalThemeModeSchema = z.enum(["dark", "light"]);
export type PortalThemeMode = z.infer<typeof PortalThemeModeSchema>;

export const MapTileThemeIdSchema = z.enum([
  "osm_standard",
  "carto_dark",
  "carto_voyager",
  "carto_positron",
  "opentopomap",
  "osm_hot",
]);
export type MapTileThemeId = z.infer<typeof MapTileThemeIdSchema>;

export const CartoTileModeSchema = z.enum(["raster", "vector"]);
export type CartoTileMode = z.infer<typeof CartoTileModeSchema>;

export const MapTileApiKeysSchema = z.object({
  carto: z.string().default(""),
  cartoTileMode: CartoTileModeSchema.default("raster"),
  cartoRasterUrl: z.string().default(""),
  cartoVectorUrl: z.string().default(""),
});
export type MapTileApiKeys = z.infer<typeof MapTileApiKeysSchema>;

export interface MapTileThemeOption {
  id: MapTileThemeId;
  name: string;
  tone: "Standard" | "Dark" | "Light" | "Terrain";
  description: string;
  url: string;
  attribution: string;
  maxZoom: number;
  subdomains?: string;
  previewUrl: string;
  requiresApiKey?: boolean;
  apiKeyProvider?: "carto";
  cartoStyle?: "dark_all" | "voyager" | "light_all";
  cartoVectorStyle?: "dark-matter-gl-style" | "voyager-gl-style" | "positron-gl-style";
}

// Tile coords for Downtown Pittsburgh at zoom 13 (x=2275, y=3089)
export const MAP_TILE_THEMES: MapTileThemeOption[] = [
  {
    id: "osm_standard",
    name: "OSM Standard",
    tone: "Standard",
    description: "Classic OpenStreetMap street map with clear labels, parks, and landmarks.",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    maxZoom: 19,
    previewUrl: "https://tile.openstreetmap.org/13/2275/3089.png",
  },
  {
    id: "carto_dark",
    name: "CartoDB Dark Matter",
    tone: "Dark",
    description: "Sleek dark-mode map that blends naturally into dark website and portal themes.",
    url: "https://{s}.basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener noreferrer">CARTO</a>',
    maxZoom: 20,
    subdomains: "abcd",
    previewUrl: "https://a.basemaps.cartocdn.com/rastertiles/dark_all/13/2275/3089.png",
    requiresApiKey: true,
    apiKeyProvider: "carto",
    cartoStyle: "dark_all",
    cartoVectorStyle: "dark-matter-gl-style",
  },
  {
    id: "carto_voyager",
    name: "CartoDB Voyager",
    tone: "Light",
    description: "Modern, clean palette with soft color contrast and crisp street typography.",
    url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener noreferrer">CARTO</a>',
    maxZoom: 20,
    subdomains: "abcd",
    previewUrl: "https://a.basemaps.cartocdn.com/rastertiles/voyager/13/2275/3089.png",
    requiresApiKey: true,
    apiKeyProvider: "carto",
    cartoStyle: "voyager",
    cartoVectorStyle: "voyager-gl-style",
  },
  {
    id: "carto_positron",
    name: "CartoDB Positron",
    tone: "Light",
    description: "Minimalist grayscale basemap that keeps focus sharply on your venue marker.",
    url: "https://{s}.basemaps.cartocdn.com/rastertiles/light_all/{z}/{x}/{y}{r}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener noreferrer">CARTO</a>',
    maxZoom: 20,
    subdomains: "abcd",
    previewUrl: "https://a.basemaps.cartocdn.com/rastertiles/light_all/13/2275/3089.png",
    requiresApiKey: true,
    apiKeyProvider: "carto",
    cartoStyle: "light_all",
    cartoVectorStyle: "positron-gl-style",
  },
  {
    id: "opentopomap",
    name: "OpenTopoMap",
    tone: "Terrain",
    description: "Topographic relief map with elevation contours, rivers, and Pittsburgh hills.",
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution:
      'Map data: &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors, <a href="http://viewfinderpanoramas.org" target="_blank" rel="noopener noreferrer">SRTM</a> | Map style: &copy; <a href="https://opentopomap.org" target="_blank" rel="noopener noreferrer">OpenTopoMap</a> (<a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer">CC-BY-SA</a>)',
    maxZoom: 17,
    previewUrl: "https://a.tile.opentopomap.org/13/2275/3089.png",
  },
  {
    id: "osm_hot",
    name: "Humanitarian (HOT)",
    tone: "Standard",
    description: "High-contrast warm street map emphasizing buildings, hospitals, and routes.",
    url: "https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors, Tiles style by <a href="https://www.hotosm.org/" target="_blank" rel="noopener noreferrer">Humanitarian OpenStreetMap Team</a>',
    maxZoom: 19,
    previewUrl: "https://a.tile.openstreetmap.fr/hot/13/2275/3089.png",
  },
];

export function getMapTileTheme(id?: string): MapTileThemeOption {
  return MAP_TILE_THEMES.find((t) => t.id === id) || MAP_TILE_THEMES[0];
}

export function getMapTileApiKey(
  tile: MapTileThemeOption,
  apiKeys?: Partial<MapTileApiKeys>
): string {
  if (!tile.apiKeyProvider) return "";
  return (apiKeys?.[tile.apiKeyProvider] || "").trim();
}

export function appendTileApiKey(url: string, key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return url;
  if (url.includes("{key}")) {
    return url.replaceAll("{key}", encodeURIComponent(trimmed));
  }
  if (/[?&]key=/.test(url)) return url;
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}key=${encodeURIComponent(trimmed)}`;
}

export function isValidRasterTemplate(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (!/^https?:\/\//i.test(trimmed)) return false;
  if (/\.json(\?|$)/i.test(trimmed) || /\.mvt(\?|$)/i.test(trimmed) || /\.pbf(\?|$)/i.test(trimmed)) {
    return false;
  }
  return trimmed.includes("{z}") && trimmed.includes("{x}") && trimmed.includes("{y}");
}

export function normalizeCustomCartoRasterUrl(
  customRaster: string,
  cartoStyle?: string
): string | null {
  let trimmed = customRaster.trim();
  if (!trimmed) return null;
  if (!/^https?:\/\//i.test(trimmed)) return null;

  // Reject vector-only URLs pasted into the raster field
  if (/\.json(\?|$)/i.test(trimmed) || /\.mvt(\?|$)/i.test(trimmed) || /\.pbf(\?|$)/i.test(trimmed)) {
    return null;
  }

  // If user pasted a CARTO base URL like "https://basemaps.cartocdn.com/rastertiles",
  // expand it to a full XYZ tile template automatically.
  const style = cartoStyle || "voyager";
  if (/^https?:\/\/([a-d]\.|\{s\}\.)?basemaps\.cartocdn\.com(\/rastertiles)?\/?(\?.*)?$/i.test(trimmed)) {
    const qIndex = trimmed.indexOf("?");
    const query = qIndex >= 0 ? trimmed.slice(qIndex) : "";
    const base = (qIndex >= 0 ? trimmed.slice(0, qIndex) : trimmed).replace(/\/+$/, "");
    const pathBase = base.endsWith("/rastertiles") ? base : `${base}/rastertiles`;
    return `${pathBase}/${style}/{z}/{x}/{y}{r}.png${query}`;
  }

  if (!isValidRasterTemplate(trimmed)) {
    return null;
  }

  trimmed = trimmed.replaceAll("{style}", style);
  return trimmed;
}

export function buildCartoRasterUrl(
  tile: MapTileThemeOption,
  apiKeys?: Partial<MapTileApiKeys>
): string {
  const customRaster = (apiKeys?.cartoRasterUrl || "").trim();
  const key = (apiKeys?.carto || "").trim();

  const normalizedCustom = normalizeCustomCartoRasterUrl(customRaster, tile.cartoStyle);
  if (normalizedCustom) {
    return key ? appendTileApiKey(normalizedCustom, key) : normalizedCustom;
  }

  return key ? appendTileApiKey(tile.url, key) : tile.url;
}

export function buildCartoVectorUrl(
  tile: MapTileThemeOption,
  apiKeys?: Partial<MapTileApiKeys>
): string {
  const customVector = (apiKeys?.cartoVectorUrl || "").trim();
  const key = (apiKeys?.carto || "").trim();
  const styleToken = tile.cartoVectorStyle || "voyager-gl-style";

  const base =
    customVector ||
    `https://basemaps.cartocdn.com/gl/${styleToken}/style.json`;

  const resolved = base
    .replaceAll("{style}", styleToken)
    .replaceAll("{rasterStyle}", tile.cartoStyle || "voyager");

  return key ? appendTileApiKey(resolved, key) : resolved;
}

export function resolveEffectiveMapTile(
  id?: string,
  apiKeys?: Partial<MapTileApiKeys>
): {
  tile: MapTileThemeOption;
  mode: CartoTileMode;
  url: string;
  vectorKind?: "style" | "mvt";
  usedFallback: boolean;
} {
  const requested = getMapTileTheme(id);
  if (requested.requiresApiKey) {
    const key = getMapTileApiKey(requested, apiKeys);
    const customRaster = (apiKeys?.cartoRasterUrl || "").trim();
    const customVector = (apiKeys?.cartoVectorUrl || "").trim();
    const preferredMode: CartoTileMode = apiKeys?.cartoTileMode === "vector" ? "vector" : "raster";
    const canUseVector = Boolean(customVector || key);
    const canUseRaster = Boolean(customRaster || key);

    if (preferredMode === "vector" && canUseVector) {
      const vectorUrl = buildCartoVectorUrl(requested, apiKeys);
      const vectorKind = /\.json(\?|$)/i.test(vectorUrl) || vectorUrl.includes("style.json") ? "style" : "mvt";
      return {
        tile: requested,
        mode: "vector",
        url: vectorUrl,
        vectorKind,
        usedFallback: false,
      };
    }

    if (canUseRaster) {
      return {
        tile: requested,
        mode: "raster",
        url: buildCartoRasterUrl(requested, apiKeys),
        usedFallback: false,
      };
    }

    if (canUseVector) {
      const vectorUrl = buildCartoVectorUrl(requested, apiKeys);
      const vectorKind = /\.json(\?|$)/i.test(vectorUrl) || vectorUrl.includes("style.json") ? "style" : "mvt";
      return {
        tile: requested,
        mode: "vector",
        url: vectorUrl,
        vectorKind,
        usedFallback: false,
      };
    }

    return {
      tile: MAP_TILE_THEMES[0],
      mode: "raster",
      url: MAP_TILE_THEMES[0].url,
      usedFallback: true,
    };
  }
  return {
    tile: requested,
    mode: "raster",
    url: requested.url,
    usedFallback: false,
  };
}

export const ThemeSocialLinksSchema = z.object({
  youtube: z.string().default("https://www.youtube.com/watch?v=v0x-fut30wE"),
  instagram: z.string().default("https://www.instagram.com/eagleburgerband"),
  facebook: z.string().default("https://www.facebook.com/col.eagleburger"),
});

export const ThemeScopeConfigSchema = z.object({
  schemeId: z.string().default("default"),
  primaryColor: z.string().default("#facc15"),       // EBB Gold / Accent
  accentColor: z.string().default("#f59e0b"),        // Secondary Accent / Amber
  logoColor: z.string().default("#facc15"),          // Dedicated Logo Emblem Hex Color
  backgroundColor: z.string().default("#020617"),    // Harmonious ambient background (slate-950)
  surfaceColor: z.string().default("#0f172a"),       // Card / Sidebar surface (slate-900)
  mutedSurfaceColor: z.string().default("#1e293b"),  // Inner wells, inputs, badges (slate-800)
  borderColor: z.string().default("#334155"),        // Card & separator borders (slate-700)
  textColor: z.string().default("#f8fafc"),          // Text (slate-50)
  tagline: z.string().default("Pittsburgh's Premier Street Brass & Battery Powerhouse"),
});

export type ThemeScopeConfig = z.infer<typeof ThemeScopeConfigSchema>;

export const PublicThemeOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().default(""),
  isDefault: z.boolean().default(false),
  primaryColor: z.string().default("#facc15"),
  accentColor: z.string().default("#f59e0b"),
  logoColor: z.string().default("#facc15"),
  backgroundColor: z.string().default("#020617"),
  surfaceColor: z.string().default("#0f172a"),
  mutedSurfaceColor: z.string().default("#1e293b"),
  borderColor: z.string().default("#334155"),
  textColor: z.string().default("#f8fafc"),
});

export type PublicThemeOption = z.infer<typeof PublicThemeOptionSchema>;

export const DEFAULT_PUBLIC_THEMES: PublicThemeOption[] = [
  {
    id: "default",
    name: "Eagleburger Gold (Default)",
    description: "The classic signature street brass dark look with gold emblem and amber highlights.",
    isDefault: true,
    primaryColor: "#facc15",
    accentColor: "#f59e0b",
    logoColor: "#facc15",
    backgroundColor: "#020617",
    surfaceColor: "#0f172a",
    mutedSurfaceColor: "#1e293b",
    borderColor: "#334155",
    textColor: "#f8fafc",
  },
  {
    id: "neon-parade",
    name: "Neon Parade",
    description: "Electric midnight navy atmosphere with cyan glow and cobalt stadium slate.",
    isDefault: false,
    primaryColor: "#38bdf8",
    accentColor: "#818cf8",
    logoColor: "#38bdf8",
    backgroundColor: "#040817",
    surfaceColor: "#091126",
    mutedSurfaceColor: "#0f1c3d",
    borderColor: "#1e2f5d",
    textColor: "#f0f9ff",
  },
  {
    id: "sousa-crimson",
    name: "Sousa Crimson",
    description: "Parade regalia with Bordeaux velvet background and ceremonial crimson brass highlights.",
    isDefault: false,
    primaryColor: "#f43f5e",
    accentColor: "#fb7185",
    logoColor: "#f43f5e",
    backgroundColor: "#0f0307",
    surfaceColor: "#1c070e",
    mutedSurfaceColor: "#2a0c16",
    borderColor: "#4c0f20",
    textColor: "#fff1f2",
  },
  {
    id: "emerald-groove",
    name: "Emerald Groove",
    description: "New Orleans second line funk with cypress night surfaces and vivid emerald accents.",
    isDefault: false,
    primaryColor: "#10b981",
    accentColor: "#34d399",
    logoColor: "#10b981",
    backgroundColor: "#02140d",
    surfaceColor: "#072618",
    mutedSurfaceColor: "#0c3623",
    borderColor: "#114b32",
    textColor: "#ecfdf5",
  },
  {
    id: "monongahela-steel",
    name: "Monongahela Steel",
    description: "Stealth industrial styling with graphite carbon background and burnished platinum accents.",
    isDefault: false,
    primaryColor: "#e2e8f0",
    accentColor: "#94a3b8",
    logoColor: "#e2e8f0",
    backgroundColor: "#090a0f",
    surfaceColor: "#13161c",
    mutedSurfaceColor: "#1c212a",
    borderColor: "#2d3545",
    textColor: "#ffffff",
  },
];

export interface PortalThemeTokens {
  primaryColor: string;
  accentColor: string;
  logoColor?: string;            // Exact logo emblem tint
  backgroundColor: string;       // Ambient background
  surfaceColor: string;          // Sidebar and primary card surfaces
  mutedSurfaceColor: string;     // Inner wells, search inputs, active badges
  borderColor: string;           // Card and separator borders
  textColor: string;             // Crisp readable text
  previewSwatches: [string, string, string, string]; // [primary, accent, surface, bg]
}

export interface PortalColorScheme extends PortalThemeTokens {
  id: PortalColorSchemeId;
  name: string;
  tagline: string;
  description: string;
  logoColor?: string;
  mode?: PortalThemeMode;
  modes: {
    dark: PortalThemeTokens;
    light: PortalThemeTokens;
  };
}

export const PORTAL_COLOR_SCHEMES: PortalColorScheme[] = [
  {
    id: "eagleburger-gold",
    name: "Eagleburger Gold",
    tagline: "Signature Brass & Street Revelry",
    description: "The flagship street brass look featuring warm honey obsidian ambient tones, brass charcoal surfaces, and amber-gold highlights.",
    primaryColor: "#facc15",
    accentColor: "#f59e0b",
    logoColor: "#facc15",
    backgroundColor: "#0a0802",
    surfaceColor: "#151105",
    mutedSurfaceColor: "#1e1808",
    borderColor: "#382c0f",
    textColor: "#fefce8",
    previewSwatches: ["#facc15", "#f59e0b", "#151105", "#0a0802"],
    modes: {
      dark: {
        primaryColor: "#facc15",
        accentColor: "#f59e0b",
        backgroundColor: "#0a0802",
        surfaceColor: "#151105",
        mutedSurfaceColor: "#1e1808",
        borderColor: "#382c0f",
        textColor: "#fefce8",
        previewSwatches: ["#facc15", "#f59e0b", "#151105", "#0a0802"],
      },
      light: {
        primaryColor: "#b45309",
        accentColor: "#d97706",
        backgroundColor: "#fefce8",
        surfaceColor: "#ffffff",
        mutedSurfaceColor: "#fef9c3",
        borderColor: "#fde047",
        textColor: "#1c1917",
        previewSwatches: ["#b45309", "#d97706", "#ffffff", "#fefce8"],
      },
    },
  },
  {
    id: "neon-parade",
    name: "Neon Parade",
    tagline: "Electric Night & Stadium Illumination",
    description: "High-contrast midnight navy atmosphere, cobalt slate surfaces, and glowing electric cyan and indigo highlights.",
    primaryColor: "#38bdf8",
    accentColor: "#818cf8",
    logoColor: "#38bdf8",
    backgroundColor: "#040817",
    surfaceColor: "#091126",
    mutedSurfaceColor: "#0f1c3d",
    borderColor: "#1e2f5d",
    textColor: "#f0f9ff",
    previewSwatches: ["#38bdf8", "#818cf8", "#091126", "#040817"],
    modes: {
      dark: {
        primaryColor: "#38bdf8",
        accentColor: "#818cf8",
        backgroundColor: "#040817",
        surfaceColor: "#091126",
        mutedSurfaceColor: "#0f1c3d",
        borderColor: "#1e2f5d",
        textColor: "#f0f9ff",
        previewSwatches: ["#38bdf8", "#818cf8", "#091126", "#040817"],
      },
      light: {
        primaryColor: "#0284c7",
        accentColor: "#6366f1",
        backgroundColor: "#f0f9ff",
        surfaceColor: "#ffffff",
        mutedSurfaceColor: "#e0f2fe",
        borderColor: "#bae6fd",
        textColor: "#0f172a",
        previewSwatches: ["#0284c7", "#6366f1", "#ffffff", "#f0f9ff"],
      },
    },
  },
  {
    id: "sousa-crimson",
    name: "Sousa Crimson",
    tagline: "Parade Regalia & Ceremonial Brass",
    description: "Traditional marching corps atmosphere with deep royal Bordeaux velvet backgrounds, garnet surfaces, and bright crimson highlights.",
    primaryColor: "#f43f5e",
    accentColor: "#fb7185",
    logoColor: "#f43f5e",
    backgroundColor: "#0f0307",
    surfaceColor: "#1c070e",
    mutedSurfaceColor: "#2a0c16",
    borderColor: "#4c0f20",
    textColor: "#fff1f2",
    previewSwatches: ["#f43f5e", "#fb7185", "#1c070e", "#0f0307"],
    modes: {
      dark: {
        primaryColor: "#f43f5e",
        accentColor: "#fb7185",
        backgroundColor: "#0f0307",
        surfaceColor: "#1c070e",
        mutedSurfaceColor: "#2a0c16",
        borderColor: "#4c0f20",
        textColor: "#fff1f2",
        previewSwatches: ["#f43f5e", "#fb7185", "#1c070e", "#0f0307"],
      },
      light: {
        primaryColor: "#be123c",
        accentColor: "#e11d48",
        backgroundColor: "#fff1f2",
        surfaceColor: "#ffffff",
        mutedSurfaceColor: "#ffe4e6",
        borderColor: "#fecdd3",
        textColor: "#1c1917",
        previewSwatches: ["#be123c", "#e11d48", "#ffffff", "#fff1f2"],
      },
    },
  },
  {
    id: "emerald-groove",
    name: "Emerald Groove",
    tagline: "New Orleans Second Line Funk",
    description: "Second line syncopation with rich bayou ambient tones, dark cypress velvet surfaces, and vivid emerald and mint highlights.",
    primaryColor: "#10b981",
    accentColor: "#34d399",
    logoColor: "#10b981",
    backgroundColor: "#02140d",
    surfaceColor: "#072618",
    mutedSurfaceColor: "#0c3623",
    borderColor: "#114b32",
    textColor: "#ecfdf5",
    previewSwatches: ["#10b981", "#34d399", "#072618", "#02140d"],
    modes: {
      dark: {
        primaryColor: "#10b981",
        accentColor: "#34d399",
        backgroundColor: "#02140d",
        surfaceColor: "#072618",
        mutedSurfaceColor: "#0c3623",
        borderColor: "#114b32",
        textColor: "#ecfdf5",
        previewSwatches: ["#10b981", "#34d399", "#072618", "#02140d"],
      },
      light: {
        primaryColor: "#047857",
        accentColor: "#059669",
        backgroundColor: "#ecfdf5",
        surfaceColor: "#ffffff",
        mutedSurfaceColor: "#d1fae5",
        borderColor: "#a7f3d0",
        textColor: "#064e3b",
        previewSwatches: ["#047857", "#059669", "#ffffff", "#ecfdf5"],
      },
    },
  },
  {
    id: "monongahela-steel",
    name: "Monongahela Steel",
    tagline: "Pittsburgh Industrial Platinum",
    description: "Minimalist stealth industrial styling with graphite carbon backgrounds, cold rolled steel surfaces, and burnished platinum accents.",
    primaryColor: "#e2e8f0",
    accentColor: "#94a3b8",
    logoColor: "#e2e8f0",
    backgroundColor: "#090a0f",
    surfaceColor: "#13161c",
    mutedSurfaceColor: "#1c212a",
    borderColor: "#2d3545",
    textColor: "#ffffff",
    previewSwatches: ["#e2e8f0", "#94a3b8", "#13161c", "#090a0f"],
    modes: {
      dark: {
        primaryColor: "#e2e8f0",
        accentColor: "#94a3b8",
        backgroundColor: "#090a0f",
        surfaceColor: "#13161c",
        mutedSurfaceColor: "#1c212a",
        borderColor: "#2d3545",
        textColor: "#ffffff",
        previewSwatches: ["#e2e8f0", "#94a3b8", "#13161c", "#090a0f"],
      },
      light: {
        primaryColor: "#334155",
        accentColor: "#64748b",
        backgroundColor: "#f8fafc",
        surfaceColor: "#ffffff",
        mutedSurfaceColor: "#f1f5f9",
        borderColor: "#cbd5e1",
        textColor: "#0f172a",
        previewSwatches: ["#334155", "#64748b", "#ffffff", "#f8fafc"],
      },
    },
  },
];

export const PortalThemeTokensSchema = z.object({
  primaryColor: z.string().default("#facc15"),
  accentColor: z.string().default("#f59e0b"),
  logoColor: z.string().optional(),
  backgroundColor: z.string().default("#0a0802"),
  surfaceColor: z.string().default("#151105"),
  mutedSurfaceColor: z.string().default("#1e1808"),
  borderColor: z.string().default("#382c0f"),
  textColor: z.string().default("#fefce8"),
  previewSwatches: z.tuple([z.string(), z.string(), z.string(), z.string()]).default(["#facc15", "#f59e0b", "#151105", "#0a0802"]),
});

export const PortalThemeOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().default(""),
  tagline: z.string().default(""),
  isDefault: z.boolean().default(false),
  primaryColor: z.string().default("#facc15"),
  accentColor: z.string().default("#f59e0b"),
  logoColor: z.string().default("#facc15"),
  backgroundColor: z.string().default("#0a0802"),
  surfaceColor: z.string().default("#151105"),
  mutedSurfaceColor: z.string().default("#1e1808"),
  borderColor: z.string().default("#382c0f"),
  textColor: z.string().default("#fefce8"),
  previewSwatches: z.tuple([z.string(), z.string(), z.string(), z.string()]).default(["#facc15", "#f59e0b", "#151105", "#0a0802"]),
  modes: z.object({
    dark: PortalThemeTokensSchema.default(() => PortalThemeTokensSchema.parse({})),
    light: PortalThemeTokensSchema.default(() => PortalThemeTokensSchema.parse({})),
  }).optional(),
});

export type PortalThemeOption = z.infer<typeof PortalThemeOptionSchema>;

export const DEFAULT_PORTAL_THEMES: PortalThemeOption[] = PORTAL_COLOR_SCHEMES.map((scheme, idx) => ({
  id: scheme.id,
  name: scheme.name,
  tagline: scheme.tagline,
  description: scheme.description,
  isDefault: idx === 0,
  primaryColor: scheme.primaryColor,
  accentColor: scheme.accentColor,
  logoColor: scheme.logoColor || scheme.primaryColor,
  backgroundColor: scheme.backgroundColor,
  surfaceColor: scheme.surfaceColor,
  mutedSurfaceColor: scheme.mutedSurfaceColor,
  borderColor: scheme.borderColor,
  textColor: scheme.textColor,
  previewSwatches: scheme.previewSwatches,
  modes: scheme.modes,
}));

export const TypographyConfigSchema = z.object({
  headingFont: z.enum([
    "montserrat",
    "oswald",
    "arvo",
    "rokkitt",
    "alfa-slab-one",
    "crete-round",
    "bree-serif",
    "cinzel",
    "playfair-display",
    "fraunces",
    "abril-fatface",
    "bebas-neue",
    "anton",
    "teko",
    "righteous",
    "syne",
    "archivo-black",
    "inter",
  ]).default("montserrat"),
  bodyFont: z.enum([
    "inter",
    "poppins",
    "plus-jakarta-sans",
    "dm-sans",
    "outfit",
    "work-sans",
    "roboto",
    "space-grotesk",
    "open-sans",
    "raleway",
    "merriweather",
    "lora",
    "bitter",
    "pt-serif",
    "source-serif-4",
    "eb-garamond",
  ]).default("inter"),
  headingTracking: z.enum(["normal", "wide", "wider"]).default("wide"),
  headingUppercase: z.boolean().default(true),
});

export type TypographyConfig = z.infer<typeof TypographyConfigSchema>;

export const VisualPolishConfigSchema = z.object({
  borderRadius: z.enum(["sharp", "modern", "pill"]).default("modern"),
  glowIntensity: z.enum(["none", "subtle", "vivid"]).default("subtle"),
  backgroundTexture: z.enum(["solid", "grid", "vignette", "mesh"]).default("solid"),
});

export type VisualPolishConfig = z.infer<typeof VisualPolishConfigSchema>;

export const BubbleDensitySchema = z.enum(["low", "medium", "high"]).default("medium");
export type BubbleDensity = z.infer<typeof BubbleDensitySchema>;

export const BubbleEffectConfigSchema = z.object({
  enabled: z.boolean().default(false),
  opacity: z.number().min(0).max(1).default(0.7),
  density: BubbleDensitySchema,
  variability: z.number().min(0).max(1).default(0.5),
});
export type BubbleEffectConfig = z.infer<typeof BubbleEffectConfigSchema>;

export const SpecialEffectsConfigSchema = z.object({
  bubbles: BubbleEffectConfigSchema.default({
    enabled: false,
    opacity: 0.7,
    density: "medium",
    variability: 0.5,
  }),
});
export type SpecialEffectsConfig = z.infer<typeof SpecialEffectsConfigSchema>;

export const ThemeSchema = z.object({
  // Global / Shared Ensemble Identity
  bandName: z.string().default("Eagleburger Band"),
  monogram: z.string().default("EBB"),
  logoUrl: z.string().default("/images/eagleburger-logo.png"),
  faviconUrl: z.string().default("/favicon.ico"),
  activeSeason: z.string().default("2026 Season"),

  // Independent Public Site Typography & Visual Atmosphere
  publicTypography: TypographyConfigSchema.default({
    headingFont: "arvo",
    bodyFont: "work-sans",
    headingTracking: "wide",
    headingUppercase: true,
  }),
  publicVisualPolish: VisualPolishConfigSchema.default({
    borderRadius: "modern",
    glowIntensity: "subtle",
    backgroundTexture: "solid",
  }),

  // Independent Musician Portal Typography & Visual Atmosphere
  portalTypography: TypographyConfigSchema.default({
    headingFont: "inter",
    bodyFont: "inter",
    headingTracking: "normal",
    headingUppercase: false,
  }),
  portalVisualPolish: VisualPolishConfigSchema.default({
    borderRadius: "modern",
    glowIntensity: "none",
    backgroundTexture: "solid",
  }),

  // Legacy / fallback fields for backwards compatibility
  typography: TypographyConfigSchema.optional(),
  visualPolish: VisualPolishConfigSchema.optional(),

  socialLinks: ThemeSocialLinksSchema.default(() => ({
    youtube: "https://www.youtube.com/watch?v=v0x-fut30wE",
    instagram: "https://www.instagram.com/eagleburgerband",
    facebook: "https://www.facebook.com/col.eagleburger",
  })),

  // Available Public Themes (Managed Presets)
  publicThemes: z.array(PublicThemeOptionSchema).default(() => DEFAULT_PUBLIC_THEMES),

  // Available Musician Portal Theme Presets (Managed Presets for Member Selection)
  portalThemes: z.array(PortalThemeOptionSchema).default(() => DEFAULT_PORTAL_THEMES),

  // Special Visual & Atmospheric Effects (Public Website Overlays)
  specialEffects: SpecialEffectsConfigSchema.default({
    bubbles: {
      enabled: false,
      opacity: 0.7,
      density: "medium",
      variability: 0.5,
    },
  }),

  // Map Tile Theme (used by both public event maps and portal rehearsal map picker)
  mapTileTheme: MapTileThemeIdSchema.default("osm_standard"),
  mapDefaultZoom: z.number().min(8).max(19).default(15),
  mapTileApiKeys: MapTileApiKeysSchema.default({
    carto: "",
    cartoTileMode: "raster",
    cartoRasterUrl: "",
    cartoVectorUrl: "",
  }),

  // Public Marketing Site Scope
  public: ThemeScopeConfigSchema.default(() => ({
    schemeId: "default",
    primaryColor: "#facc15",
    accentColor: "#f59e0b",
    logoColor: "#facc15",
    backgroundColor: "#020617",
    surfaceColor: "#0f172a",
    mutedSurfaceColor: "#1e293b",
    borderColor: "#334155",
    textColor: "#f8fafc",
    tagline: "Pittsburgh's Premier Street Brass & Battery Powerhouse",
  })),

  // Musician Portal Scope
  portal: ThemeScopeConfigSchema.default(() => ({
    schemeId: "eagleburger-gold",
    primaryColor: "#facc15",
    accentColor: "#f59e0b",
    logoColor: "#facc15",
    backgroundColor: "#0a0802",
    surfaceColor: "#151105",
    mutedSurfaceColor: "#1e1808",
    borderColor: "#382c0f",
    textColor: "#fefce8",
    tagline: "Musician Operations & Repertoire Command Center",
  })),

  // Backwards compatibility legacy flat fields
  primaryColor: z.string().default("#facc15"),
  accentColor: z.string().default("#0f172a"),
  logoColor: z.string().default("#facc15"),
  subheading: z.string().default("Brass, percussion, and mobile street revelry."),

  schemaVersion: z.number().default(2),
  updatedAt: z.string().default(() => new Date().toISOString()),
});

export type ThemeConfig = z.infer<typeof ThemeSchema>;

export function getPortalColorScheme(
  id: string, 
  mode: PortalThemeMode = "dark",
  availableSchemes: PortalColorScheme[] = PORTAL_COLOR_SCHEMES
): PortalColorScheme {
  const base = availableSchemes.find((s) => s.id === id) || availableSchemes[0] || PORTAL_COLOR_SCHEMES[0];
  const tokens = base.modes?.[mode] || base.modes?.dark || {
    primaryColor: base.primaryColor,
    accentColor: base.accentColor,
    logoColor: base.logoColor,
    backgroundColor: base.backgroundColor,
    surfaceColor: base.surfaceColor,
    mutedSurfaceColor: base.mutedSurfaceColor,
    borderColor: base.borderColor,
    textColor: base.textColor,
    previewSwatches: base.previewSwatches,
  };

  const effectiveLogoColor = (mode === "light" && base.logoColor === base.primaryColor)
    ? tokens.primaryColor
    : (tokens.logoColor || base.logoColor || tokens.primaryColor);

  return {
    ...base,
    ...tokens,
    logoColor: effectiveLogoColor,
    mode,
  };
}

export function hslToHex(h: number, s: number, l: number): string {
  l /= 100;
  const a = (s * Math.min(l, 1 - l)) / 100;
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export function generateComplementaryThemePalette(themeScope: "public" | "portal" = "public"): {
  name: string;
  description: string;
  primaryColor: string;
  accentColor: string;
  logoColor: string;
  backgroundColor: string;
  surfaceColor: string;
  mutedSurfaceColor: string;
  borderColor: string;
  textColor: string;
  previewSwatches: [string, string, string, string];
} {
  const baseHue = Math.floor(Math.random() * 360);
  const accentHue = (baseHue + 150 + Math.floor(Math.random() * 60)) % 360;

  const primaryColor = hslToHex(baseHue, 90, 58);
  const accentColor = hslToHex(accentHue, 85, 62);
  const logoColor = primaryColor;
  const backgroundColor = hslToHex(baseHue, 50, 4);
  const surfaceColor = hslToHex(baseHue, 40, 9);
  const mutedSurfaceColor = hslToHex(baseHue, 35, 14);
  const borderColor = hslToHex(baseHue, 30, 22);
  const textColor = hslToHex(baseHue, 15, 97);

  const names = [
    { min: 0, max: 25, label: "Crimson Brass" },
    { min: 25, max: 50, label: "Amber Horn" },
    { min: 50, max: 75, label: "Golden Fanfare" },
    { min: 75, max: 155, label: "Emerald Groove" },
    { min: 155, max: 195, label: "Cyan Parade" },
    { min: 195, max: 245, label: "Cobalt Rhythm" },
    { min: 245, max: 285, label: "Indigo March" },
    { min: 285, max: 325, label: "Velvet Sousa" },
    { min: 325, max: 360, label: "Ruby Battery" },
  ];
  const matched = names.find((n) => baseHue >= n.min && baseHue < n.max) || { label: "Harmonic Brass" };
  const randomSuffix = Math.floor(100 + Math.random() * 900);

  return {
    name: `${matched.label} ${randomSuffix}`,
    description: `Complementary palette generated from ${matched.label.toLowerCase()} harmonies for ${themeScope === "public" ? "public visitors" : "musicians"}.`,
    primaryColor,
    accentColor,
    logoColor,
    backgroundColor,
    surfaceColor,
    mutedSurfaceColor,
    borderColor,
    textColor,
    previewSwatches: [primaryColor, accentColor, surfaceColor, backgroundColor],
  };
}

