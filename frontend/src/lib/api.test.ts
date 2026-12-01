import { describe, expect, it, vi } from "vitest";
import { ApiError, apiRequest } from "@/lib/api";

describe("apiRequest", () => {
  it("sends credentials=include and JSON content-type for string bodies", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );

    const data = await apiRequest<{ ok: boolean }>("/api/v1/test", {
      method: "POST",
      body: JSON.stringify({ hello: "world" }),
    });

    expect(data).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/v1/test");
    expect(init?.credentials).toBe("include");
    expect(new Headers(init?.headers).get("Content-Type")).toBe("application/json");
  });

  it("does not force JSON content-type when sending FormData", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ url: "/api/v1/media/files/x.png" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );

    const form = new FormData();
    form.append("file", new Blob(["png"], { type: "image/png" }), "cover.png");

    await apiRequest("/api/v1/media/upload", { method: "POST", body: form });

    const [, init] = fetchMock.mock.calls[0];
    expect(new Headers(init?.headers).has("Content-Type")).toBe(false);
  });

  it("returns undefined on 204 No Content", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status: 204 })
    );

    const res = await apiRequest<void>("/api/v1/items/1", { method: "DELETE" });
    expect(res).toBeUndefined();
  });

  it("throws ApiError with string detail message from JSON error response", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ detail: "Credenciales incorrectas." }), {
        status: 401,
        headers: { "content-type": "application/json" },
      })
    );

    await expect(apiRequest("/api/v1/auth/login")).rejects.toMatchObject({
      name: "Error",
      message: "Credenciales incorrectas.",
      status: 401,
    });
  });

  it("joins validation error arrays from FastAPI 422 responses", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          detail: [{ msg: "Campo obligatorio" }, { msg: "Longitud mínima 6" }],
        }),
        {
          status: 422,
          headers: { "content-type": "application/json" },
        }
      )
    );

    try {
      await apiRequest("/api/v1/auth/register");
      expect.unreachable("should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(422);
      expect((err as ApiError).message).toBe(
        "Campo obligatorio. Longitud mínima 6"
      );
    }
  });

  it("handles plain text error responses and empty error bodies", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("Bad Gateway", {
        status: 502,
        headers: { "content-type": "text/plain" },
      })
    );

    await expect(apiRequest("/api/v1/down")).rejects.toMatchObject({
      message: "Bad Gateway",
      status: 502,
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("", { status: 500 })
    );

    await expect(apiRequest("/api/v1/err")).rejects.toMatchObject({
      message: "Ocurrió un error al procesar la solicitud.",
      status: 500,
    });
  });
});
