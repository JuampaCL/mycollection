import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Navbar } from "@/components/Navbar";

const pushMock = vi.fn();
const logoutMock = vi.fn();
let mockAuth = {
  user: null as null | { id: string; username: string; display_name: string },
  loading: false,
  logout: logoutMock,
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
  usePathname: () => "/dashboard",
}));

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => mockAuth,
}));

describe("Navbar", () => {
  it("shows login and register buttons when user is logged out", () => {
    mockAuth = { user: null, loading: false, logout: logoutMock };
    render(<Navbar />);

    expect(screen.getByRole("link", { name: "Iniciar sesión" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: "Crear cuenta" })).toHaveAttribute("href", "/register");
    expect(screen.queryByRole("button", { name: /Salir/i })).not.toBeInTheDocument();
  });

  it("shows navigation links, user handle, mobile menu, and handles logout", async () => {
    const user = userEvent.setup();
    logoutMock.mockResolvedValueOnce(undefined);
    mockAuth = {
      user: { id: "u-1", username: "sofia", display_name: "Sofía" },
      loading: false,
      logout: logoutMock,
    };

    render(<Navbar />);

    expect(screen.getByRole("link", { name: /Mis Colecciones/i })).toHaveAttribute("href", "/dashboard");
    expect(screen.getByRole("link", { name: /Explorar Personas/i })).toHaveAttribute("href", "/explore");
    expect(screen.getByRole("link", { name: /Mi Perfil/i })).toHaveAttribute("href", "/profile");
    expect(screen.getByText("@sofia")).toBeInTheDocument();

    // Open mobile menu
    await user.click(screen.getByRole("button", { name: "Abrir menú" }));
    expect(screen.getByText("Ver mi vista pública")).toBeInTheDocument();

    // Logout
    await user.click(screen.getByRole("button", { name: /Salir/i }));
    expect(logoutMock).toHaveBeenCalledTimes(1);
    expect(pushMock).toHaveBeenCalledWith("/login");
  });
});
