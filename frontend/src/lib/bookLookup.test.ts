import { afterEach, describe, expect, it, vi } from "vitest";
import { mapOpenLibraryDoc, searchBooks } from "@/lib/bookLookup";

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
    });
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
