/**
 * Búsqueda de libros en Open Library (https://openlibrary.org/developers/api).
 *
 * Es un catálogo público, gratuito y sin clave, con CORS abierto, así que se
 * consulta directo desde el navegador. Pedimos la "mejor edición" de cada obra
 * (priorizando ediciones en español) para obtener una editorial e ISBN
 * concretos en vez de la lista de todas las ediciones.
 */

export interface BookSuggestion {
  /** Clave de la obra en Open Library, p. ej. "/works/OL893415W". */
  key: string;
  title: string;
  authors: string[];
  publisher: string | null;
  year: number | null;
  isbn: string | null;
  /** Idioma legible ("Español", "Inglés"...) si se conoce. */
  language: string | null;
  coverUrl: string | null;
  /** Encuadernación legible ("Tapa dura", "Rústica"...) si se conoce. */
  format: string | null;
  /** Cantidad de ediciones de la obra (solo en resultados de búsqueda). */
  editionCount: number;
}

const SEARCH_URL = "https://openlibrary.org/search.json";
const COVER_URL = "https://covers.openlibrary.org/b/id";

const FIELDS = [
  "key",
  "title",
  "author_name",
  "first_publish_year",
  "cover_i",
  "edition_count",
  "editions",
  "editions.key",
  "editions.title",
  "editions.subtitle",
  "editions.publisher",
  "editions.isbn",
  "editions.publish_date",
  "editions.language",
  "editions.cover_i",
].join(",");

const LANGUAGE_LABELS: Record<string, string> = {
  spa: "Español",
  eng: "Inglés",
  por: "Portugués",
  fre: "Francés",
  fra: "Francés",
  ger: "Alemán",
  deu: "Alemán",
  ita: "Italiano",
  cat: "Catalán",
  jpn: "Japonés",
};

const FORMAT_LABELS: Record<string, string> = {
  hardcover: "Tapa dura",
  "tapa dura": "Tapa dura",
  paperback: "Rústica",
  "mass market paperback": "Rústica (bolsillo)",
  "tapa blanda": "Rústica",
  rústica: "Rústica",
  ebook: "Ebook",
};

interface OpenLibraryEdition {
  key?: string;
  title?: string;
  subtitle?: string;
  publisher?: string[];
  isbn?: string[];
  publish_date?: string[];
  language?: string[];
  cover_i?: number;
}

interface OpenLibraryDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  cover_i?: number;
  edition_count?: number;
  editions?: { docs?: OpenLibraryEdition[] };
}

interface OpenLibrarySearchResponse {
  docs?: OpenLibraryDoc[];
}

function pickIsbn(isbns: string[] | undefined): string | null {
  if (!isbns || isbns.length === 0) return null;
  const clean = isbns.map((i) => i.replace(/[^0-9Xx]/g, ""));
  return clean.find((i) => i.length === 13) ?? clean.find((i) => i.length === 10) ?? null;
}

function parseYear(dates: string[] | undefined): number | null {
  for (const d of dates ?? []) {
    const match = d.match(/\b(\d{4})\b/);
    if (match) return Number(match[1]);
  }
  return null;
}

/** Une título y subtítulo, p. ej. "El Señor de los Anillos: La Comunidad del Anillo". */
export function fullTitle(title: string | undefined, subtitle?: string): string {
  const main = (title ?? "").trim();
  const sub = (subtitle ?? "").trim();
  if (!sub || main.toLowerCase().includes(sub.toLowerCase())) return main;
  return main ? `${main}: ${sub}` : sub;
}

export function mapOpenLibraryDoc(doc: OpenLibraryDoc): BookSuggestion | null {
  const edition = doc.editions?.docs?.[0];
  const title = edition?.title
    ? fullTitle(edition.title, edition.subtitle)
    : (doc.title ?? "").trim();
  if (!title || !doc.key) return null;

  const coverId = edition?.cover_i ?? doc.cover_i;
  const langCode = edition?.language?.[0];

  return {
    key: doc.key,
    title,
    authors: doc.author_name ?? [],
    publisher: edition?.publisher?.[0]?.trim() || null,
    year: parseYear(edition?.publish_date) ?? doc.first_publish_year ?? null,
    isbn: pickIsbn(edition?.isbn),
    language: langCode ? LANGUAGE_LABELS[langCode] ?? null : null,
    coverUrl: coverId ? `${COVER_URL}/${coverId}-L.jpg` : null,
    format: null,
    editionCount: doc.edition_count ?? 0,
  };
}

interface OpenLibraryEditionRecord {
  key?: string;
  title?: string;
  subtitle?: string;
  publishers?: string[];
  publish_date?: string;
  isbn_13?: string[];
  isbn_10?: string[];
  languages?: { key?: string }[];
  covers?: number[];
  physical_format?: string;
}

function mapFormat(format: string | undefined): string | null {
  if (!format) return null;
  const clean = format.trim();
  return FORMAT_LABELS[clean.toLowerCase()] ?? (clean || null);
}

export function mapOpenLibraryEdition(
  record: OpenLibraryEditionRecord,
  work: BookSuggestion
): BookSuggestion | null {
  const title = fullTitle(record.title, record.subtitle);
  if (!title || !record.key) return null;
  const langCode = record.languages?.[0]?.key?.split("/").pop();
  const coverId = record.covers?.find((c) => c > 0);
  return {
    key: record.key,
    title,
    authors: work.authors,
    publisher: record.publishers?.[0]?.trim() || null,
    year: parseYear(record.publish_date ? [record.publish_date] : undefined),
    isbn: pickIsbn([...(record.isbn_13 ?? []), ...(record.isbn_10 ?? [])]),
    language: langCode ? LANGUAGE_LABELS[langCode] ?? null : null,
    coverUrl: coverId ? `${COVER_URL}/${coverId}-L.jpg` : null,
    format: mapFormat(record.physical_format),
    editionCount: 0,
  };
}

/**
 * Lista las ediciones de una obra (incluye tomos sueltos de una saga cuando
 * Open Library los agrupa en la misma obra). Las ediciones en español van
 * primero y, dentro de cada grupo, las más recientes.
 */
export async function fetchEditions(
  work: BookSuggestion,
  signal?: AbortSignal,
  limit = 200
): Promise<BookSuggestion[]> {
  const res = await fetch(
    `https://openlibrary.org${work.key}/editions.json?limit=${limit}`,
    { signal }
  );
  if (!res.ok) {
    throw new Error(`Open Library respondió ${res.status}`);
  }
  const data = (await res.json()) as { entries?: OpenLibraryEditionRecord[] };
  const editions = (data.entries ?? [])
    .map((e) => mapOpenLibraryEdition(e, work))
    .filter((e): e is BookSuggestion => e !== null);
  const rank = (e: BookSuggestion) => (e.language === "Español" ? 0 : 1);
  return editions.sort(
    (a, b) => rank(a) - rank(b) || (b.year ?? 0) - (a.year ?? 0)
  );
}

export async function searchBooks(
  query: string,
  signal?: AbortSignal,
  limit = 6
): Promise<BookSuggestion[]> {
  const params = new URLSearchParams({
    q: query,
    limit: String(limit),
    lang: "es",
    fields: FIELDS,
  });
  const res = await fetch(`${SEARCH_URL}?${params.toString()}`, { signal });
  if (!res.ok) {
    throw new Error(`Open Library respondió ${res.status}`);
  }
  const data = (await res.json()) as OpenLibrarySearchResponse;
  return (data.docs ?? [])
    .map(mapOpenLibraryDoc)
    .filter((s): s is BookSuggestion => s !== null);
}
