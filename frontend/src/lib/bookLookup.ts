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
}

const SEARCH_URL = "https://openlibrary.org/search.json";
const COVER_URL = "https://covers.openlibrary.org/b/id";

const FIELDS = [
  "key",
  "title",
  "author_name",
  "first_publish_year",
  "cover_i",
  "editions",
  "editions.key",
  "editions.title",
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

interface OpenLibraryEdition {
  key?: string;
  title?: string;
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

export function mapOpenLibraryDoc(doc: OpenLibraryDoc): BookSuggestion | null {
  const edition = doc.editions?.docs?.[0];
  const title = (edition?.title || doc.title || "").trim();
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
  };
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
