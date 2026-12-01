import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CollectionModal } from "@/components/CollectionModal";
import type { Collection } from "@/lib/types";

const baseCollection: Collection = {
  id: "col-1",
  owner_id: "u-1",
  name: "Vinilos 80s",
  description: "Rock en español",
  category: "vinyl",
  custom_category_label: null,
  cover_image_url: null,
  is_private: false,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  owned_count: 2,
  wishlist_count: 1,
  total_items: 3,
  preview_images: [],
  owner: null,
};

describe("CollectionModal", () => {
  it("creates a private 'other' collection with custom category label", async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    const onClose = vi.fn();

    const created: Collection = {
      ...baseCollection,
      id: "col-2",
      name: "Tazas del Mundo",
      category: "other",
      custom_category_label: "Cerámica",
      is_private: true,
    };

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(created), {
        status: 201,
        headers: { "content-type": "application/json" },
      })
    );

    render(<CollectionModal onClose={onClose} onSaved={onSaved} />);

    await user.type(
      screen.getByPlaceholderText(/Vinilos Rock Nacional/i),
      "Tazas del Mundo"
    );
    await user.selectOptions(screen.getByRole("combobox"), "other");
    await user.type(
      screen.getByPlaceholderText(/Tazas, Relojes/i),
      "Cerámica"
    );
    await user.click(screen.getByRole("button", { name: /Privada \(solo yo\)/i }));
    await user.click(screen.getByRole("button", { name: "Crear colección" }));

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith(created);
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/v1/collections");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toMatchObject({
      name: "Tazas del Mundo",
      category: "other",
      custom_category_label: "Cerámica",
      is_private: true,
    });
  });

  it("edits an existing collection via PATCH and surfaces API errors", async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    const onClose = vi.fn();

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: "Error del servidor" }), {
        status: 500,
        headers: { "content-type": "application/json" },
      })
    );

    render(
      <CollectionModal
        collection={baseCollection}
        onClose={onClose}
        onSaved={onSaved}
      />
    );

    expect(screen.getByText("Editar colección")).toBeInTheDocument();
    const nameInput = screen.getByDisplayValue("Vinilos 80s");
    await user.clear(nameInput);
    await user.type(nameInput, "Vinilos Actualizados");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => {
      expect(screen.getByText("Error del servidor")).toBeInTheDocument();
    });
    expect(onSaved).not.toHaveBeenCalled();
  });
});
