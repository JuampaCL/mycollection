/**
 * Discos (vinilos y CDs) desde MusicBrainz (https://musicbrainz.org/doc/MusicBrainz_API).
 * Es abierto, sin clave y con CORS. Cada resultado es un lanzamiento concreto
 * (prensado/edición), con sello, número de catálogo, país y formato. Las
 * portadas vienen de Cover Art Archive y pueden no existir.
 */
import { joinMeta, parseYear, type CatalogProvider, type CatalogSuggestion } from "./types";

const SEARCH_URL = "https://musicbrainz.org/ws/2/release";

interface MbRelease {
  id?: string;
  title?: string;
  date?: string;
  country?: string;
  disambiguation?: string;
  "artist-credit"?: { name?: string; joinphrase?: string; artist?: { name?: string } }[];
  "label-info"?: { "catalog-number"?: string; label?: { name?: string } }[];
  media?: { format?: string; "track-count"?: number }[];
}

export type MusicFormat = "vinyl" | "cd";

const SPECIAL_REGIONS: Record<string, string> = { XE: "Europa", XW: "Mundial", XU: "Desconocido" };

export function countryName(code: string | undefined): string | null {
  if (!code) return null;
  if (SPECIAL_REGIONS[code]) return SPECIAL_REGIONS[code];
  try {
    return new Intl.DisplayNames(["es"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** Arma una consulta Lucene que busca las palabras en título y artista. */
export function buildMusicQuery(text: string): string {
  const words = text
    .replace(/[+\-&|!(){}[\]^"~*?:\\/]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "";
  const terms = words.map((w, i) => (i === words.length - 1 ? `${w}*` : w)).join(" OR ");
  return `release:(${terms}) OR artist:(${terms})`;
}

function isFormat(release: MbRelease, format: MusicFormat): boolean {
  const formats = (release.media ?? []).map((m) => (m.format ?? "").toLowerCase());
  return formats.some((f) => (format === "vinyl" ? f.includes("vinyl") : f.includes("cd")));
}

function describeMedia(media: MbRelease["media"]): string | null {
  if (!media || media.length === 0) return null;
  const formats = media.map((m) => m.format).filter(Boolean) as string[];
  if (formats.length === 0) return null;
  const first = formats[0];
  return formats.every((f) => f === first) && formats.length > 1
    ? `${formats.length}×${first}`
    : formats.join(" + ");
}

export function mapRelease(release: MbRelease, format: MusicFormat): CatalogSuggestion | null {
  if (!release.id || !release.title) return null;
  const artist =
    (release["artist-credit"] ?? [])
      .map((c) => `${c.name ?? c.artist?.name ?? ""}${c.joinphrase ?? ""}`)
      .join("")
      .trim() || null;
  const labelInfo = release["label-info"]?.find((l) => l.label?.name) ?? release["label-info"]?.[0];
  const label = labelInfo?.label?.name ?? null;
  const catalogNumber =
    labelInfo?.["catalog-number"] && labelInfo["catalog-number"] !== "[none]"
      ? labelInfo["catalog-number"]
      : null;
  const mediaText = describeMedia(release.media);
  const country = countryName(release.country);
  const year = parseYear(release.date);

  const extra: Record<string, string> = {};
  if (format === "cd") {
    const discs = (release.media ?? []).filter((m) => (m.format ?? "").toLowerCase().includes("cd")).length;
    if (discs > 0) extra.Discos = discs === 1 ? "1 CD" : `${discs} CDs`;
    if (country) extra["País"] = country;
  }

  return {
    key: release.id,
    title: release.title,
    meta: joinMeta([artist, label, year, mediaText, country]),
    creator: artist,
    brand: label,
    model: joinMeta([release.disambiguation || null, mediaText, catalogNumber]) || null,
    year,
    extra,
    coverUrl: `https://coverartarchive.org/release/${release.id}/front-500`,
    coverUnverified: true,
  };
}

export function musicBrainzProvider(format: MusicFormat): CatalogProvider {
  return {
    name: "MusicBrainz",
    async search(query, signal) {
      const q = buildMusicQuery(query);
      if (!q) return [];
      const params = new URLSearchParams({ query: q, fmt: "json", limit: "25" });
      const res = await fetch(`${SEARCH_URL}?${params.toString()}`, { signal });
      if (!res.ok) throw new Error(`MusicBrainz respondió ${res.status}`);
      const data = (await res.json()) as { releases?: MbRelease[] };
      const releases = data.releases ?? [];
      // Primero los lanzamientos en el formato de la colección, sin perder el orden de relevancia.
      const sorted = [
        ...releases.filter((r) => isFormat(r, format)),
        ...releases.filter((r) => !isFormat(r, format)),
      ];
      return sorted
        .map((r) => mapRelease(r, format))
        .filter((s): s is CatalogSuggestion => s !== null)
        .slice(0, 10);
    },
  };
}
