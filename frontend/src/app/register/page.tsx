"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export default function RegisterPage() {
  const { user, loading, register } = useAuth();
  const router = useRouter();

  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) {
      router.replace("/dashboard");
    }
  }, [loading, user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register({
        display_name: displayName,
        username,
        email,
        password,
      });
      router.push("/dashboard");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo crear la cuenta."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md items-center px-4 py-12">
      <div className="w-full rounded-3xl border border-[#E7E2DA] bg-white p-7 shadow-sm">
        <h1 className="font-display text-2xl font-bold text-[#1C1917]">
          Crea tu cuenta
        </h1>
        <p className="mt-1 text-sm text-[#57534E]">
          Empieza a catalogar tus colecciones y evita regalos repetidos.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-[#1C1917]">
              Nombre visible
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Ej. Juan Pérez"
              className="w-full rounded-xl border border-[#E7E2DA] px-3.5 py-2.5 text-sm focus:border-[#C85A32] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#1C1917]">
              Nombre de usuario
            </label>
            <div className="flex items-center rounded-xl border border-[#E7E2DA] px-3 focus-within:border-[#C85A32]">
              <span className="text-sm text-[#78716C]">@</span>
              <input
                type="text"
                required
                minLength={3}
                maxLength={30}
                value={username}
                onChange={(e) =>
                  setUsername(e.target.value.toLowerCase().replace(/\s+/g, ""))
                }
                placeholder="juanperez"
                className="w-full bg-transparent px-1.5 py-2.5 text-sm focus:outline-none"
              />
            </div>
            <p className="mt-1 text-[11px] text-[#78716C]">
              Solo letras minúsculas, números, puntos, guiones o guion bajo.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#1C1917]">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="juan@ejemplo.com"
              className="w-full rounded-xl border border-[#E7E2DA] px-3.5 py-2.5 text-sm focus:border-[#C85A32] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#1C1917]">
              Contraseña
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              className="w-full rounded-xl border border-[#E7E2DA] px-3.5 py-2.5 text-sm focus:border-[#C85A32] focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#C85A32] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#AE4924] disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Registrarme
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-[#57534E]">
          ¿Ya tienes cuenta?{" "}
          <Link
            href="/login"
            className="font-semibold text-[#C85A32] hover:underline"
          >
            Iniciar sesión
          </Link>
        </p>
      </div>
    </div>
  );
}
