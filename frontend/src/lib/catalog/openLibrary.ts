import {
  fetchEditions,
  searchBooks,
  type BookSuggestion,
} from "@/lib/bookLookup";
import { joinMeta, type CatalogProvider, type CatalogSuggestion } from "./types";

function toSuggestion(book: BookSuggestion, withIsbn: boolean): CatalogSuggestion {
  const extra: Record<string, string> = {};
  if (book.language) extra.Idioma = book.language;
  if (book.format) extra.Formato = book.format;
  return {
    key: book.key,
    title: book.title,
    meta: joinMeta([book.authors.slice(0, 2).join(", "), book.publisher, book.year]),
    creator: book.authors.length ? book.authors.slice(0, 3).join(", ") : null,
    brand: book.publisher,
    // En libros el campo es "Edición / ISBN"; en cómics es "Tomo / Número".
    model: withIsbn ? book.isbn : null,
    year: book.year,
    extra,
    coverUrl: book.coverUrl,
    editionCount: book.editionCount,
    raw: book,
  };
}

export function openLibraryProvider(withIsbn: boolean): CatalogProvider {
  return {
    name: "Open Library",
    async search(query, signal) {
      const books = await searchBooks(query, signal);
      return books.map((b) => toSuggestion(b, withIsbn));
    },
    async editions(suggestion, signal) {
      const editions = await fetchEditions(suggestion.raw as BookSuggestion, signal);
      return editions.map((b) => toSuggestion(b, withIsbn));
    },
  };
}
