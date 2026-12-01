import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import type { User } from "@/lib/types";

const sampleUser: User = {
  id: "u-1",
  email: "sofia@example.com",
  username: "sofia",
  display_name: "Sofía",
  bio: null,
  avatar_url: null,
  created_at: "2026-01-01T00:00:00Z",
};

function AuthHarness() {
  const { user, loading, login, register, logout } = useAuth();
  return (
    <div>
      <p data-testid="loading">{String(loading)}</p>
      <p data-testid="user">{user ? user.username : "anon"}</p>
      <button
        type="button"
        onClick={() => void login({ identifier: "sofia", password: "Secret!" })}
      >
        DoLogin
      </button>
      <button
        type="button"
        onClick={() =>
          void register({
            email: "new@example.com",
            username: "nuevo",
            display_name: "Nuevo",
            password: "Secret!",
          })
        }
      >
        DoRegister
      </button>
      <button type="button" onClick={() => void logout()}>
        DoLogout
      </button>
    </div>
  );
}

describe("AuthContext", () => {
  it("hydrates authenticated user from /api/v1/auth/me", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(sampleUser), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("loading")).toHaveTextContent("false");
    });
    expect(screen.getByTestId("user")).toHaveTextContent("sofia");
  });

  it("supports login, register, and logout transitions", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      // initial /auth/me -> 401
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: "Unauthorized" }), {
          status: 401,
          headers: { "content-type": "application/json" },
        })
      )
      // login -> 200
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ access_token: "tok", token_type: "bearer", user: sampleUser }),
          { status: 200, headers: { "content-type": "application/json" } }
        )
      )
      // logout -> 200
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: "ok" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        })
      )
      // register -> 201
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "tok2",
            token_type: "bearer",
            user: { ...sampleUser, username: "nuevo" },
          }),
          { status: 201, headers: { "content-type": "application/json" } }
        )
      );

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("loading")).toHaveTextContent("false");
    });
    expect(screen.getByTestId("user")).toHaveTextContent("anon");

    await user.click(screen.getByRole("button", { name: "DoLogin" }));
    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("sofia");
    });

    await user.click(screen.getByRole("button", { name: "DoLogout" }));
    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("anon");
    });

    await user.click(screen.getByRole("button", { name: "DoRegister" }));
    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("nuevo");
    });

    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("throws when useAuth is used outside AuthProvider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<AuthHarness />)).toThrow(
      "useAuth debe usarse dentro de AuthProvider."
    );
    spy.mockRestore();
  });
});
