import { afterEach, describe, expect, it, vi } from "vitest";
import { getCatalogProvider } from "@/lib/catalog";
import { buildMusicQuery, mapRelease, musicBrainzProvider } from "@/lib/catalog/musicbrainz";
import { buildWikidataSearch, wikidataProvider } from "@/lib/catalog/wikidata";

afterEach(() => {
  vi.restoreAllMocks();
});

function json(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200 });
}

const clicsVinyl = {
  id: "mbid-vinyl",
  title: "Clics modernos",
  date: "1983-11",
  country: "AR",
  "artist-credit": [{ name: "Charly García" }],
  "label-info": [{ "catalog-number": "SG 50.006", label: { name: "SG Discos" } }],
  media: [{ format: '12" Vinyl', "track-count": 9 }],
};

const clicsCd = {
  id: "mbid-cd",
  title: "Clics modernos",
  date: "1993",
  country: "AR",
  "artist-credit": [{ name: "Charly García" }],
  "label-info": [{ "catalog-number": "[none]", label: { name: "Sony Music" } }],
  media: [{ format: "CD" }, { format: "CD" }],
};

describe("getCatalogProvider", () => {
  it("picks a public catalog per category", () => {
    expect(getCatalogProvider("books")?.name).toBe("Open Library");
    expect(getCatalogProvider("comics")?.name).toBe("Open Library");
    expect(getCatalogProvider("vinyl")?.name).toBe("MusicBrainz");
    expect(getCatalogProvider("cds")?.name).toBe("MusicBrainz");
    expect(getCatalogProvider("video_games")?.name).toBe("Wikidata");
    expect(getCatalogProvider("board_games")?.name).toBe("Wikidata");
    expect(getCatalogProvider("movies")?.name).toBe("Wikidata");
    expect(getCatalogProvider("stickers")).toBeNull();
    expect(getCatalogProvider("figures")).toBeNull();
    expect(getCatalogProvider("other")).toBeNull();
  });
});

describe("MusicBrainz", () => {
  it("builds a title-or-artist query with prefix match on the last word", () => {
    expect(buildMusicQuery("charly clics mod")).toBe(
      "release:(charly OR clics OR mod*) OR artist:(charly OR clics OR mod*)"
    );
    expect(buildMusicQuery('  "(":  ')).toBe("");
  });

  it("maps a vinyl release to the form fields", () => {
    expect(mapRelease(clicsVinyl, "vinyl")).toMatchObject({
      key: "mbid-vinyl",
      title: "Clics modernos",
      creator: "Charly García",
      brand: "SG Discos",
      model: '12" Vinyl · SG 50.006',
      year: 1983,
      extra: {},
      meta: 'Charly García · SG Discos · 1983 · 12" Vinyl · Argentina',
      coverUrl: "https://coverartarchive.org/release/mbid-vinyl/front-500",
      coverUnverified: true,
    });
  });

  it("fills disc count and country for CDs and skips placeholder catalog numbers", () => {
    expect(mapRelease(clicsCd, "cd")).toMatchObject({
      model: "2×CD",
      extra: { Discos: "2 CDs", País: "Argentina" },
    });
  });

  it("lists releases in the collection's format first", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(json({ releases: [clicsCd, clicsVinyl] }));

    const results = await musicBrainzProvider("vinyl").search("clics");

    expect(results.map((r) => r.key)).toEqual(["mbid-vinyl", "mbid-cd"]);
    const url = new URL(String(fetchMock.mock.calls[0][0]));
    expect(url.origin + url.pathname).toBe("https://musicbrainz.org/ws/2/release");
    expect(url.searchParams.get("fmt")).toBe("json");
    expect(url.searchParams.get("query")).toBe("release:(clics*) OR artist:(clics*)");
  });
});

describe("Wikidata", () => {
  it("restricts the search to the category's entity types", () => {
    expect(buildWikidataSearch("catan", "board_games")).toBe("haswbstatement:P31=Q131436 catan*");
    expect(buildWikidataSearch("zelda tears", "video_games")).toBe(
      "haswbstatement:P31=Q7889 zelda tears*"
    );
  });

  it("resolves referenced names and maps board game fields", async () => {
    const item = (id: string) => ({ mainsnak: { datavalue: { value: { id } } } });
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(json({ query: { search: [{ title: "Q17271" }] } }))
      .mockResolvedValueOnce(
        json({
          entities: {
            Q17271: {
              id: "Q17271",
              labels: { es: { value: "Catan" }, en: { value: "Catan" } },
              claims: {
                P287: [item("Q66617")],
                P123: [item("Q100"), item("Q101")],
                P577: [{ mainsnak: { datavalue: { value: { time: "+1995-00-00T00:00:00Z" } } } }],
                P1872: [{ mainsnak: { datavalue: { value: { amount: "+3" } } } }],
                P1873: [{ mainsnak: { datavalue: { value: { amount: "+4" } } } }],
                P18: [{ mainsnak: { datavalue: { value: "Catan box.jpg" } } }],
              },
            },
          },
        })
      )
      .mockResolvedValueOnce(
        json({
          entities: {
            Q66617: { labels: { en: { value: "Klaus Teuber" } } },
            Q100: { labels: { es: { value: "Kosmos" } } },
            Q101: { labels: { es: { value: "Devir" } } },
          },
        })
      );

    const [catan] = await wikidataProvider("board_games").search("catan");

    expect(catan).toMatchObject({
      key: "Q17271",
      title: "Catan",
      creator: "Klaus Teuber",
      brand: "Kosmos, Devir",
      year: 1995,
      extra: { Jugadores: "3-4 jugadores" },
      coverUrl:
        "https://commons.wikimedia.org/wiki/Special:FilePath/Catan%20box.jpg?width=500",
    });
    const first = new URL(String(fetchMock.mock.calls[0][0]));
    expect(first.searchParams.get("origin")).toBe("*");
    expect(first.searchParams.get("srsearch")).toBe("haswbstatement:P31=Q131436 catan*");
    const refs = new URL(String(fetchMock.mock.calls[2][0]));
    expect(refs.searchParams.get("ids")).toBe("Q66617|Q100|Q101");
  });

  it("returns nothing without hitting entity details when search is empty", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(json({ query: { search: [] } }));
    await expect(wikidataProvider("movies").search("xyz")).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
