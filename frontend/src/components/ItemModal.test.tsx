import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ItemModal } from "@/components/ItemModal";
import type { Item } from "@/lib/types";

const sampleItem: Item = {
  id: "item-1",
  collection_id: "col-1",
  title: "Dune",
  status: "wishlist",
  creator: "Frank Herbert",
  brand: "Nova",
  model_or_edition: "Tapa dura",
  release_year: 1965,
  condition: "sealed",
  tags: ["sci-fi"],
  extra_attributes: { Idioma: "Español" },
  notes: "Busco edición ilustrada",
  image_url: null,
  image_source: "none",
  acquired_at: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/**
 * Mockea fetch: las consultas a Open Library (autocompletado de libros)
 * devuelven `books`, y las llamadas a la API propia devuelven `apiBody`.
 */
function mockFetch(
  apiBody: unknown,
  apiStatus = 200,
  books: unknown[] = [],
  editions: unknown[] = []
) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    if (String(input).includes("/editions.json")) {
      return jsonResponse({ entries: editions });
    }
    if (String(input).startsWith("https://openlibrary.org/")) {
      return jsonResponse({ docs: books });
    }
    if (String(input).startsWith("https://musicbrainz.org/")) {
      return jsonResponse({ releases: books });
    }
    return jsonResponse(apiBody, apiStatus);
  });
}

function apiCalls(fetchMock: ReturnType<typeof mockFetch>) {
  return fetchMock.mock.calls.filter(
    ([url]) =>
      !String(url).startsWith("https://openlibrary.org/") &&
      !String(url).startsWith("https://musicbrainz.org/")
  );
}

describe("ItemModal", () => {
  it("submits a new wishlist item with category extra fields and deduplicated tags", async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    const onClose = vi.fn();

    const fetchMock = mockFetch(sampleItem, 201);

    render(
      <ItemModal
        collectionId="col-1"
        category="books"
        onClose={onClose}
        onSaved={onSaved}
      />
    );

    // Dynamic labels for books category
    expect(screen.getByText("Autor / Autora")).toBeInTheDocument();
    expect(screen.getByText("Editorial")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Lo quiero \(Wishlist\)/i }));
    await user.type(screen.getByPlaceholderText("Ej. Dune"), "Dune");
    await user.type(screen.getByPlaceholderText(/Frank Herbert/i), "Frank Herbert");
    await user.type(screen.getByPlaceholderText(/Minotauro/i), "Nova");
    await user.type(screen.getByPlaceholderText("Español / Inglés"), "Español");

    // Add tags including duplicate (case-insensitive)
    const tagInput = screen.getByPlaceholderText(/clásico, primera edición/i);
    await user.type(tagInput, "sci-fi{Enter}");
    await user.type(tagInput, "SCI-FI{Enter}");
    await user.type(tagInput, "clásico");
    await user.click(screen.getByRole("button", { name: "Agregar" }));

    expect(screen.getByText("#sci-fi")).toBeInTheDocument();
    expect(screen.getByText("#clásico")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Agregar ítem" }));

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith(sampleItem);
    });

    const [url, init] = apiCalls(fetchMock)[0];
    expect(url).toBe("/api/v1/collections/col-1/items");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toMatchObject({
      title: "Dune",
      status: "wishlist",
      creator: "Frank Herbert",
      brand: "Nova",
      tags: ["sci-fi", "clásico"],
      extra_attributes: { Idioma: "Español" },
    });
  });

  it("edits an existing item via PATCH", async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();

    const fetchMock = mockFetch({ ...sampleItem, title: "Dune Messiah" });

    render(
      <ItemModal
        collectionId="col-1"
        category="books"
        item={sampleItem}
        onClose={vi.fn()}
        onSaved={onSaved}
      />
    );

    const titleInput = screen.getByDisplayValue("Dune");
    await user.clear(titleInput);
    await user.type(titleInput, "Dune Messiah");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalled();
    });
    expect(apiCalls(fetchMock)[0][0]).toBe("/api/v1/items/item-1");
    expect(apiCalls(fetchMock)[0][1]?.method).toBe("PATCH");
  });
  it("autocompletes book data from Open Library and keeps it editable", async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    const fetchMock = mockFetch(sampleItem, 201, [
      {
        key: "/works/OL893415W",
        title: "Dune",
        author_name: ["Frank Herbert"],
        first_publish_year: 1965,
        cover_i: 123,
        editions: {
          docs: [
            {
              key: "/books/OL1M",
              title: "Dune",
              publisher: ["Debolsillo"],
              isbn: ["8497596823", "9788497596824"],
              publish_date: ["2003"],
              language: ["spa"],
              cover_i: 456,
            },
          ],
        },
      },
    ]);

    render(
      <ItemModal
        collectionId="col-1"
        category="books"
        onClose={vi.fn()}
        onSaved={onSaved}
      />
    );

    await user.type(screen.getByPlaceholderText("Ej. Dune"), "dun");
    const option = await screen.findByRole("option", { name: /Dune/ });
    expect(option).toHaveTextContent("Frank Herbert · Debolsillo · 2003");

    const searchUrl = new URL(
      String(
        fetchMock.mock.calls.find(([u]) =>
          String(u).startsWith("https://openlibrary.org/")
        )![0]
      )
    );
    expect(searchUrl.searchParams.get("q")).toBe("dun");

    await user.click(option);

    expect(screen.getByPlaceholderText("Ej. Dune")).toHaveValue("Dune");
    expect(screen.getByPlaceholderText(/Frank Herbert/i)).toHaveValue("Frank Herbert");
    expect(screen.getByPlaceholderText(/Minotauro/i)).toHaveValue("Debolsillo");
    expect(screen.getByPlaceholderText(/Tapa dura ilustrada/i)).toHaveValue("9788497596824");
    expect(screen.getByPlaceholderText("Ej. 1983")).toHaveValue(2003);
    expect(screen.getByPlaceholderText("Español / Inglés")).toHaveValue("Español");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    // Todo sigue editable tras elegir la sugerencia
    const publisher = screen.getByPlaceholderText(/Minotauro/i);
    await user.clear(publisher);
    await user.type(publisher, "Acervo");

    await user.click(screen.getByRole("button", { name: "Agregar ítem" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());

    const [, init] = apiCalls(fetchMock)[0];
    expect(JSON.parse(String(init?.body))).toMatchObject({
      title: "Dune",
      creator: "Frank Herbert",
      brand: "Acervo",
      model_or_edition: "9788497596824",
      release_year: 2003,
      extra_attributes: { Idioma: "Español" },
      image_url: "https://covers.openlibrary.org/b/id/456-L.jpg",
      image_source: "url",
    });
  });

  it("has no catalog autocomplete for categories without a public catalog", async () => {
    const user = userEvent.setup();
    const fetchMock = mockFetch(sampleItem);

    render(
      <ItemModal
        collectionId="col-1"
        category="stickers"
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />
    );

    const input = screen.getByPlaceholderText("Ej. Lionel Messi #19");
    expect(input).not.toHaveAttribute("role", "combobox");
    await user.type(input, "Messi");
    await new Promise((r) => setTimeout(r, 450));
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("lets the user pick a specific volume or edition of the chosen work", async () => {
    const user = userEvent.setup();
    mockFetch(
      sampleItem,
      201,
      [
        {
          key: "/works/OL27448W",
          title: "The Lord of the Rings",
          author_name: ["J.R.R. Tolkien"],
          edition_count: 3,
          editions: {
            docs: [
              {
                title: "El Señor de los Anillos",
                subtitle: "III. El Retorno del Rey",
                publisher: ["Minotauro"],
                isbn: ["9789505470662"],
                publish_date: ["2004"],
                language: ["spa"],
                cover_i: 10,
              },
            ],
          },
        },
      ],
      [
        {
          key: "/books/OL2M",
          title: "El Señor de los Anillos",
          subtitle: "I. La Comunidad del Anillo",
          publishers: ["Minotauro"],
          publish_date: "2002",
          isbn_13: ["9788445071403"],
          languages: [{ key: "/languages/spa" }],
          covers: [99],
          physical_format: "Hardcover",
        },
        {
          key: "/books/OL4M",
          title: "El Señor de los Anillos",
          subtitle: "II. Las Dos Torres",
          publishers: ["Minotauro"],
          publish_date: "2002",
          languages: [{ key: "/languages/spa" }],
        },
      ]
    );

    render(
      <ItemModal collectionId="col-1" category="books" onClose={vi.fn()} onSaved={vi.fn()} />
    );

    await user.type(screen.getByPlaceholderText("Ej. Dune"), "señor de los anillos");
    await user.click(
      await screen.findByRole("option", { name: /III\. El Retorno del Rey/ })
    );
    expect(screen.getByPlaceholderText("Ej. Dune")).toHaveValue(
      "El Señor de los Anillos: III. El Retorno del Rey"
    );

    await user.click(screen.getByRole("button", { name: /Elegir otra edición o tomo/ }));
    await user.type(await screen.findByLabelText("Filtrar ediciones"), "comunidad");
    expect(screen.queryByText(/Las Dos Torres/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /La Comunidad del Anillo/ }));

    expect(screen.getByPlaceholderText("Ej. Dune")).toHaveValue(
      "El Señor de los Anillos: I. La Comunidad del Anillo"
    );
    expect(screen.getByPlaceholderText(/Frank Herbert/i)).toHaveValue("J.R.R. Tolkien");
    expect(screen.getByPlaceholderText(/Tapa dura ilustrada/i)).toHaveValue("9788445071403");
    expect(screen.getByPlaceholderText("Ej. 1983")).toHaveValue(2002);
    expect(screen.getByPlaceholderText("Tapa dura / Rústica")).toHaveValue("Tapa dura");
    // La portada del tomo anterior se reemplaza por la del tomo elegido
    expect(screen.getByText("https://covers.openlibrary.org/b/id/99-L.jpg")).toBeInTheDocument();
  });

  it("autocompletes vinyl releases from MusicBrainz", async () => {
    const user = userEvent.setup();
    mockFetch(sampleItem, 201, [
      {
        id: "mbid-1",
        title: "Clics modernos",
        date: "1983",
        country: "AR",
        "artist-credit": [{ name: "Charly García" }],
        "label-info": [{ "catalog-number": "SG 50.006", label: { name: "SG Discos" } }],
        media: [{ format: '12" Vinyl' }],
      },
    ]);

    render(
      <ItemModal collectionId="col-1" category="vinyl" onClose={vi.fn()} onSaved={vi.fn()} />
    );

    const input = screen.getByPlaceholderText("Ej. Clics Modernos");
    await user.type(input, "clics");
    await user.click(await screen.findByRole("option", { name: /Clics modernos/ }));

    expect(input).toHaveValue("Clics modernos");
    expect(screen.getByPlaceholderText(/Charly García, Pink Floyd/)).toHaveValue("Charly García");
    expect(screen.getByPlaceholderText(/SG Discos, Harvest/)).toHaveValue("SG Discos");
    expect(screen.getByPlaceholderText(/LP 180g/)).toHaveValue('12" Vinyl · SG 50.006');
    expect(screen.getByPlaceholderText("Ej. 1983")).toHaveValue(1983);
  });

});
