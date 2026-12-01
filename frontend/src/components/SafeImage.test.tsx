import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SafeImage } from "@/components/SafeImage";

describe("SafeImage", () => {
  it("renders fallback placeholder when src is null or empty", () => {
    render(<SafeImage src={null} alt="Portada" fallbackText="Sin imagen" />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText("Sin imagen")).toBeInTheDocument();
  });

  it("renders image and falls back when image fails to load", () => {
    render(
      <SafeImage
        src="https://example.com/broken.jpg"
        alt="Clics Modernos"
        fallbackText="Clics Modernos"
      />
    );

    const img = screen.getByRole("img", { name: "Clics Modernos" });
    expect(img).toHaveAttribute("src", "https://example.com/broken.jpg");

    fireEvent.error(img);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText("Clics Modernos")).toBeInTheDocument();
  });
});
