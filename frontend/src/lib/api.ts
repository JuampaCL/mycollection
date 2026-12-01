export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;

  const headers = new Headers(options.headers);
  if (!isFormData && options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: "include",
  });

  if (response.status === 204) {
    return undefined as T;
  }

  let data: unknown = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await response.json();
  } else {
    const text = await response.text();
    data = text ? { detail: text } : null;
  }

  if (!response.ok) {
    const errPayload = data as { detail?: string | { msg?: string }[] } | null;
    let message = "Ocurrió un error al procesar la solicitud.";
    if (errPayload?.detail) {
      if (typeof errPayload.detail === "string") {
        message = errPayload.detail;
      } else if (Array.isArray(errPayload.detail) && errPayload.detail.length > 0) {
        message = errPayload.detail
          .map((d) => d.msg || "Dato inválido")
          .join(". ");
      }
    }
    throw new ApiError(message, response.status);
  }

  return data as T;
}
