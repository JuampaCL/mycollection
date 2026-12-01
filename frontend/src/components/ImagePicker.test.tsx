import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ImagePicker } from "@/components/ImagePicker";

describe("ImagePicker", () => {
  it("validates URL scheme and applies valid pasted URLs", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <ImagePicker
        value=""
        imageSource="none"
        onChange={onChange}
        title="Dune"
        category="books"
      />
    );

    await user.click(screen.getByRole("button", { name: /Pegar URL/i }));
    const urlInput = screen.getByPlaceholderText("https://ejemplo.com/portada.jpg");

    await user.type(urlInput, "ftp://invalid.com/cover.jpg");
    await user.click(screen.getByRole("button", { name: "Usar URL" }));
    expect(
      screen.getByText("La URL debe comenzar con http:// o https://")
    ).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();

    await user.clear(urlInput);
    await user.type(urlInput, "https://cdn.example.com/dune.jpg");
    await user.click(screen.getByRole("button", { name: "Usar URL" }));
    expect(onChange).toHaveBeenCalledWith("https://cdn.example.com/dune.jpg", "url");
  });

  it("searches catalog images and imports selected image", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            query_used: "Clics Modernos Charly García",
            results: [
              {
                url: "https://img.example.com/clics.jpg",
                thumbnail_url: "https://img.example.com/clics-thumb.jpg",
                title: "Clics Modernos — Charly García",
                source: "iTunes",
                width: 600,
                height: 600,
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            url: "/api/v1/media/files/imported-123.jpg",
            imported: true,
            storage: "local",
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      );

    render(
      <ImagePicker
        value=""
        imageSource="none"
        onChange={onChange}
        title="Clics Modernos"
        creator="Charly García"
        category="vinyl"
      />
    );

    await user.click(screen.getByRole("button", { name: /Buscar imagen ahora/i }));

    await waitFor(() => {
      expect(screen.getByText("Clics Modernos — Charly García")).toBeInTheDocument();
    });

    await user.click(screen.getByText("Clics Modernos — Charly García"));

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(
        "/api/v1/media/files/imported-123.jpg",
        "search"
      );
    });
  });

  it("rejects files larger than 5MB and allows removing selected image", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    const { container } = render(
      <ImagePicker
        value="/api/v1/media/files/existing.png"
        imageSource="upload"
        onChange={onChange}
      />
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const hugeFile = new File([new Uint8Array(5 * 1024 * 1024 + 5)], "big.png", {
      type: "image/png",
    });
    fireEvent.change(fileInput, { target: { files: [hugeFile] } });

    expect(
      screen.getByText("La imagen supera el máximo permitido de 5 MB.")
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Quitar imagen/i }));
    expect(onChange).toHaveBeenCalledWith("", "none");
  });
});
