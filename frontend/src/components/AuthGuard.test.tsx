import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AuthGuard } from "@/components/AuthGuard";

const replaceMock = vi.fn();
let mockPathname = "/dashboard";
let mockAuthState = {
  user: null as null | { id: string; username: string },
  loading: false,
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
  usePathname: () => mockPathname,
}));

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => mockAuthState,
}));

describe("AuthGuard", () => {
  it("renders loading state while session is verifying", () => {
    mockAuthState = { user: null, loading: true };
    render(
      <AuthGuard>
        <div>Contenido protegido</div>
      </AuthGuard>
    );
    expect(screen.getByText("Verificando sesión...")).toBeInTheDocument();
    expect(screen.queryByText("Contenido protegido")).not.toBeInTheDocument();
    expect(replaceMock).not.toHaveBeenCalled();
  });

  it("redirects unauthenticated users to login with encoded next path", async () => {
    mockPathname = "/users/sofia";
    mockAuthState = { user: null, loading: false };
    render(
      <AuthGuard>
        <div>Contenido protegido</div>
      </AuthGuard>
    );

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith(
        `/login?next=${encodeURIComponent("/users/sofia")}`
      );
    });
    expect(screen.queryByText("Contenido protegido")).not.toBeInTheDocument();
  });

  it("renders protected children when user is authenticated", () => {
    mockAuthState = { user: { id: "1", username: "sofia" }, loading: false };
    render(
      <AuthGuard>
        <div>Contenido protegido</div>
      </AuthGuard>
    );
    expect(screen.getByText("Contenido protegido")).toBeInTheDocument();
    expect(replaceMock).not.toHaveBeenCalled();
  });
});
