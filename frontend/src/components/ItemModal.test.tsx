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

describe("ItemModal", () => {
  it("submits a new wishlist item with category extra fields and deduplicated tags", async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    const onClose = vi.fn();

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(sampleItem), {
        status: 201,
        headers: { "content-type": "application/json" },
      })
    );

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

    const [url, init] = fetchMock.mock.calls[0];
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

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ ...sampleItem, title: "Dune Messiah" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );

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
    expect(fetchMock.mock.calls[0][0]).toBe("/api/v1/items/item-1");
    expect(fetchMock.mock.calls[0][1]?.method).toBe("PATCH");
  });
});
