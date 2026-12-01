import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ItemDetailModal } from "@/components/ItemDetailModal";
import type { Item } from "@/lib/types";

const itemFixture: Item = {
  id: "i-1",
  collection_id: "c-1",
  title: "Clics Modernos",
  status: "wishlist",
  creator: "Charly García",
  brand: "SG Discos",
  model_or_edition: "LP 180g",
  release_year: 1983,
  condition: "mint",
  tags: ["rock", "argentino"],
  extra_attributes: { RPM: "33 RPM" },
  notes: "Edición remasterizada",
  image_url: null,
  image_source: "none",
  acquired_at: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

describe("ItemDetailModal", () => {
  it("renders metadata and exposes owner controls when isOwner is true", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    const onToggleStatus = vi.fn();

    render(
      <ItemDetailModal
        item={itemFixture}
        category="vinyl"
        isOwner={true}
        onClose={onClose}
        onEdit={onEdit}
        onDelete={onDelete}
        onToggleStatus={onToggleStatus}
      />
    );

    expect(screen.getByRole("heading", { name: "Clics Modernos" })).toBeInTheDocument();
    expect(screen.getByText("Lo quiere (Wishlist)")).toBeInTheDocument();
    expect(screen.getByText("Charly García")).toBeInTheDocument();
    expect(screen.getByText("SG Discos")).toBeInTheDocument();
    expect(screen.getByText("Impecable (Mint)")).toBeInTheDocument();
    expect(screen.getByText("33 RPM")).toBeInTheDocument();
    expect(screen.getByText("#rock")).toBeInTheDocument();
    expect(screen.getByText("Edición remasterizada")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Marcar como Lo tengo" }));
    expect(onToggleStatus).toHaveBeenCalledWith(itemFixture);

    await user.click(screen.getByRole("button", { name: /Editar/i }));
    expect(onEdit).toHaveBeenCalledWith(itemFixture);
  });

  it("hides owner controls for visitors", () => {
    render(
      <ItemDetailModal
        item={{ ...itemFixture, status: "owned" }}
        category="vinyl"
        isOwner={false}
        onClose={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onToggleStatus={vi.fn()}
      />
    );

    expect(screen.getByText("Ya lo tiene")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Mover a Wishlist/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Editar/i })).not.toBeInTheDocument();
  });
});
