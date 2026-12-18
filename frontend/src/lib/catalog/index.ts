import type { CollectionCategory } from "@/lib/types";
import { musicBrainzProvider } from "./musicbrainz";
import { openLibraryProvider } from "./openLibrary";
import type { CatalogProvider } from "./types";
import { wikidataProvider } from "./wikidata";

export type { CatalogProvider, CatalogSuggestion } from "./types";

/**
 * Catálogo público usado para autocompletar cada categoría. Figuritas,
 * figuras y "otros" no tienen un catálogo abierto confiable, así que quedan
 * sin autocompletado.
 */
export function getCatalogProvider(category: CollectionCategory): CatalogProvider | null {
  switch (category) {
    case "books":
      return openLibraryProvider(true);
    case "comics":
      return openLibraryProvider(false);
    case "vinyl":
      return musicBrainzProvider("vinyl");
    case "cds":
      return musicBrainzProvider("cd");
    case "video_games":
    case "board_games":
    case "movies":
      return wikidataProvider(category);
    default:
      return null;
  }
}
