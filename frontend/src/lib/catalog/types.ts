/**
 * Tipos comunes del autocompletado por catálogo. Cada categoría de colección
 * puede tener un proveedor (Open Library, MusicBrainz, Wikidata...) que
 * traduce sus resultados a los campos del formulario de ítems.
 */

export interface CatalogSuggestion {
  /** Identificador estable dentro del proveedor. */
  key: string;
  title: string;
  /** Línea secundaria que se muestra bajo el título en la lista. */
  meta: string;
  /** Campo "creador" del formulario (autor, artista, estudio, director...). */
  creator: string | null;
  /** Campo "marca" (editorial, sello, plataforma, distribuidora...). */
  brand: string | null;
  /** Campo "modelo / edición" (ISBN, prensado, formato...). */
  model: string | null;
  year: number | null;
  /** Atributos extra de la categoría, por su clave (Idioma, País...). */
  extra: Record<string, string>;
  coverUrl: string | null;
  /** true si la portada puede no existir y hay que comprobarla antes de usarla. */
  coverUnverified?: boolean;
  /** Si es mayor que 1, se ofrece elegir otra edición (solo libros). */
  editionCount?: number;
  /** Datos originales del proveedor, para pedir ediciones u otros detalles. */
  raw?: unknown;
}

export interface CatalogProvider {
  /** Nombre visible del catálogo, p. ej. "Open Library". */
  name: string;
  search(query: string, signal?: AbortSignal): Promise<CatalogSuggestion[]>;
  /** Ediciones o tomos de una sugerencia, si el catálogo lo permite. */
  editions?(
    suggestion: CatalogSuggestion,
    signal?: AbortSignal
  ): Promise<CatalogSuggestion[]>;
}

export function joinMeta(parts: (string | number | null | undefined)[]): string {
  return parts.filter((p) => p !== null && p !== undefined && p !== "").join(" · ");
}

export function parseYear(value: string | null | undefined): number | null {
  const match = value?.match(/\b(\d{4})\b/);
  return match ? Number(match[1]) : null;
}
