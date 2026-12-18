import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchEditions,
  fullTitle,
  mapOpenLibraryDoc,
  searchBooks,
  type BookSuggestion,
} from "@/lib/bookLookup";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("mapOpenLibraryDoc", () => {
  it("prefers the matched edition's data and ISBN-13", () => {
    expect(
      mapOpenLibraryDoc({
        key: "/works/OL1W",
        title: "Dune",
        author_name: ["Frank Herbert"],
        first_publish_year: 1965,
        cover_i: 1,
        editions: {
          docs: [
            {
              title: "Dune (edición en español)",
              publisher: ["Nova"],
              isbn: ["8466353734", "978-84-663-5373-6"],
              publish_date: ["mayo de 2021"],
              language: ["spa"],
            },
          ],
        },
      })
    ).toEqual({
      key: "/works/OL1W",
      title: "Dune (edición en español)",
      authors: ["Frank Herbert"],
      publisher: "Nova",
      year: 2021,
      isbn: "9788466353736",
      language: "Español",
      coverUrl: "https://covers.openlibrary.org/b/id/1-L.jpg",
      format: null,
      editionCount: 0,
    });
  });

  it("falls back to work data when there is no edition", () => {
    expect(
      mapOpenLibraryDoc({ key: "/works/OL2W", title: "Ficciones", first_publish_year: 1944 })
    ).toEqual({
      key: "/works/OL2W",
      title: "Ficciones",
      authors: [],
      publisher: null,
      year: 1944,
      isbn: null,
      language: null,
      coverUrl: null,
      format: null,
      editionCount: 0,
    });
  });

  it("includes the edition subtitle so volumes are distinguishable", () => {
    const book = mapOpenLibraryDoc({
      key: "/works/OL27448W",
      title: "The Lord of the Rings",
      edition_count: 250,
      editions: {
        docs: [{ title: "El Señor de los Anillos", subtitle: "III. El Retorno del Rey" }],
      },
    });
    expect(book?.title).toBe("El Señor de los Anillos: III. El Retorno del Rey");
    expect(book?.editionCount).toBe(250);
  });

  it("skips docs without title or key", () => {
    expect(mapOpenLibraryDoc({ key: "/works/OL3W" })).toBeNull();
    expect(mapOpenLibraryDoc({ title: "Sin clave" })).toBeNull();
  });
});

describe("searchBooks", () => {
  it("queries Open Library with edition fields and Spanish preference", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ docs: [] }), { status: 200 }));

    await expect(searchBooks("el aleph")).resolves.toEqual([]);

    const url = new URL(String(fetchMock.mock.calls[0][0]));
    expect(url.origin + url.pathname).toBe("https://openlibrary.org/search.json");
    expect(url.searchParams.get("q")).toBe("el aleph");
    expect(url.searchParams.get("lang")).toBe("es");
    expect(url.searchParams.get("fields")).toContain("editions.isbn");
  });

  it("throws when Open Library fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("", { status: 503 }));
    await expect(searchBooks("dune")).rejects.toThrow("503");
  });
});

describe("fullTitle", () => {
  it("joins title and subtitle without repeating", () => {
    expect(fullTitle("Dune", "")).toBe("Dune");
    expect(fullTitle("El Señor de los Anillos", "La Comunidad del Anillo")).toBe(
      "El Señor de los Anillos: La Comunidad del Anillo"
    );
    expect(fullTitle("Dune: la saga", "la saga")).toBe("Dune: la saga");
  });
});

describe("fetchEditions", () => {
  const work: BookSuggestion = {
    key: "/works/OL27448W",
    title: "El Señor de los Anillos",
    authors: ["J.R.R. Tolkien"],
    publisher: null,
    year: null,
    isbn: null,
    language: null,
    coverUrl: null,
    format: null,
    editionCount: 3,
  };

  it("maps editions and lists Spanish ones first, newest first", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          entries: [
            {
              key: "/books/OL1M",
              title: "The Fellowship of the Ring",
              publishers: ["Allen & Unwin"],
              publish_date: "1954",
              languages: [{ key: "/languages/eng" }],
            },
            {
              key: "/books/OL2M",
              title: "El Señor de los Anillos",
              subtitle: "I. La Comunidad del Anillo",
              publishers: ["Minotauro"],
              publish_date: "2002",
              isbn_10: ["8445071408"],
              isbn_13: ["9788445071403"],
              languages: [{ key: "/languages/spa" }],
              covers: [-1, 99],
              physical_format: "Paperback",
            },
            {
              key: "/books/OL3M",
              title: "La Comunidad del Anillo",
              publish_date: "15 de octubre de 2012",
              languages: [{ key: "/languages/spa" }],
            },
          ],
        }),
        { status: 200 }
      )
    );

    const editions = await fetchEditions(work);

    expect(String(fetchMock.mock.calls[0][0])).toBe(
      "https://openlibrary.org/works/OL27448W/editions.json?limit=200"
    );
    expect(editions.map((e) => e.key)).toEqual(["/books/OL3M", "/books/OL2M", "/books/OL1M"]);
    expect(editions[1]).toEqual({
      key: "/books/OL2M",
      title: "El Señor de los Anillos: I. La Comunidad del Anillo",
      authors: ["J.R.R. Tolkien"],
      publisher: "Minotauro",
      year: 2002,
      isbn: "9788445071403",
      language: "Español",
      coverUrl: "https://covers.openlibrary.org/b/id/99-L.jpg",
      format: "Rústica",
      editionCount: 0,
    });
  });
});
