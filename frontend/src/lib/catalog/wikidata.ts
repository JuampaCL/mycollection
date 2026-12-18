/**
 * Videojuegos, juegos de mesa y películas/series desde Wikidata
 * (https://www.wikidata.org/w/api.php). Abierto, sin clave y con CORS
 * (origin=*). Se hacen tres consultas: búsqueda por tipo de entidad, detalle
 * de las entidades encontradas y nombres de las entidades referenciadas
 * (estudios, editoriales, directores...).
 */
import { joinMeta, parseYear, type CatalogProvider, type CatalogSuggestion } from "./types";

const API_URL = "https://www.wikidata.org/w/api.php";

export type WikidataKind = "video_games" | "board_games" | "movies";

/** Clases (P31 "es un/a") que se buscan para cada categoría. */
const CLASSES: Record<WikidataKind, string[]> = {
  video_games: ["Q7889"],
  board_games: ["Q131436"],
  movies: ["Q11424", "Q24869", "Q202866", "Q29168811", "Q5398426", "Q581714", "Q1259759"],
};

interface Snak {
  mainsnak?: { datavalue?: { value?: unknown } };
}

interface WdEntity {
  id?: string;
  labels?: Record<string, { value?: string }>;
  descriptions?: Record<string, { value?: string }>;
  claims?: Record<string, Snak[]>;
}

function label(entity: WdEntity | undefined): string | null {
  return entity?.labels?.es?.value ?? entity?.labels?.en?.value ?? null;
}

function itemIds(entity: WdEntity, prop: string): string[] {
  return (entity.claims?.[prop] ?? [])
    .map((c) => (c.mainsnak?.datavalue?.value as { id?: string } | undefined)?.id)
    .filter((id): id is string => Boolean(id));
}

function firstTime(entity: WdEntity, props: string[]): number | null {
  const years = props
    .flatMap((p) => entity.claims?.[p] ?? [])
    .map((c) => parseYear((c.mainsnak?.datavalue?.value as { time?: string } | undefined)?.time))
    .filter((y): y is number => y !== null);
  return years.length ? Math.min(...years) : null;
}

function quantity(entity: WdEntity, prop: string): number | null {
  const raw = (entity.claims?.[prop]?.[0]?.mainsnak?.datavalue?.value as { amount?: string } | undefined)
    ?.amount;
  return raw ? Number(raw) : null;
}

function imageUrl(entity: WdEntity): string | null {
  const file = entity.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
  return typeof file === "string"
    ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=500`
    : null;
}

/** Propiedades de cada categoría: creador, marca y datos para la línea secundaria. */
const PROPS: Record<WikidataKind, { creator: string[]; brand: string[]; meta: string[] }> = {
  // desarrollador, editor / plataformas
  video_games: { creator: ["P178", "P123"], brand: [], meta: ["P400"] },
  // diseñador / editorial
  board_games: { creator: ["P287"], brand: ["P123"], meta: [] },
  // director o creador / distribuidora
  movies: { creator: ["P57", "P170"], brand: ["P750"], meta: [] },
};

export function mapEntity(
  entity: WdEntity,
  kind: WikidataKind,
  names: Record<string, string>
): CatalogSuggestion | null {
  const title = label(entity);
  if (!entity.id || !title) return null;
  const props = PROPS[kind];
  const namesFor = (ps: string[], max = 2) => {
    for (const p of ps) {
      const list = itemIds(entity, p).map((id) => names[id]).filter(Boolean);
      if (list.length) return list.slice(0, max).join(", ");
    }
    return null;
  };
  const creator = namesFor(props.creator);
  const brand = namesFor(props.brand);
  const metaExtra = namesFor(props.meta, 3);
  const year = firstTime(entity, ["P577", "P580"]);

  const extra: Record<string, string> = {};
  if (kind === "board_games") {
    const min = quantity(entity, "P1872");
    const max = quantity(entity, "P1873");
    if (min && max) extra.Jugadores = min === max ? `${min} jugadores` : `${min}-${max} jugadores`;
    else if (min) extra.Jugadores = `${min}+ jugadores`;
  }

  return {
    key: entity.id,
    title,
    meta: joinMeta([creator, brand, year, metaExtra]),
    creator,
    brand,
    model: null,
    year,
    extra,
    coverUrl: imageUrl(entity),
  };
}

async function wdGet<T>(params: Record<string, string>, signal?: AbortSignal): Promise<T> {
  const query = new URLSearchParams({ ...params, format: "json", origin: "*" });
  const res = await fetch(`${API_URL}?${query.toString()}`, { signal });
  if (!res.ok) throw new Error(`Wikidata respondió ${res.status}`);
  return (await res.json()) as T;
}

export function buildWikidataSearch(text: string, kind: WikidataKind): string {
  const words = text.replace(/["*]/g, " ").split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  words[words.length - 1] += "*";
  const classes = CLASSES[kind].map((q) => `P31=${q}`).join("|");
  return `haswbstatement:${classes} ${words.join(" ")}`;
}

export function wikidataProvider(kind: WikidataKind): CatalogProvider {
  return {
    name: "Wikidata",
    async search(query, signal) {
      const srsearch = buildWikidataSearch(query, kind);
      if (!srsearch) return [];
      const found = await wdGet<{ query?: { search?: { title?: string }[] } }>(
        { action: "query", list: "search", srsearch, srlimit: "8" },
        signal
      );
      const ids = (found.query?.search ?? []).map((r) => r.title).filter(Boolean) as string[];
      if (ids.length === 0) return [];

      const details = await wdGet<{ entities?: Record<string, WdEntity> }>(
        {
          action: "wbgetentities",
          ids: ids.join("|"),
          props: "labels|claims",
          languages: "es|en",
        },
        signal
      );
      const entities = ids.map((id) => details.entities?.[id]).filter(Boolean) as WdEntity[];

      const props = PROPS[kind];
      const refIds = Array.from(
        new Set(
          entities.flatMap((e) =>
            [...props.creator, ...props.brand, ...props.meta].flatMap((p) => itemIds(e, p))
          )
        )
      ).slice(0, 50);
      const names: Record<string, string> = {};
      if (refIds.length) {
        const refs = await wdGet<{ entities?: Record<string, WdEntity> }>(
          { action: "wbgetentities", ids: refIds.join("|"), props: "labels", languages: "es|en" },
          signal
        );
        for (const [id, e] of Object.entries(refs.entities ?? {})) {
          const name = label(e);
          if (name) names[id] = name;
        }
      }

      return entities
        .map((e) => mapEntity(e, kind, names))
        .filter((s): s is CatalogSuggestion => s !== null);
    },
  };
}
