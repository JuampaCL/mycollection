"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Disc3,
  Gift,
  Loader2,
  Search,
  Users,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export default function HomePage() {
  const { user, loading, login } = useAuth();
  const router = useRouter();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) {
      router.replace("/dashboard");
    }
  }, [loading, user, router]);

  const handleQuickLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login({ identifier, password });
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo iniciar sesión.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || user) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#C85A32]" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="grid items-center gap-10 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#E7E2DA] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#C85A32] shadow-xs">
            <Disc3 className="h-4 w-4" />
            Catálogo personal y guía anti-regalos repetidos
          </div>

          <h1 className="font-display text-4xl font-extrabold tracking-tight text-[#1C1917] sm:text-5xl">
            Muestra lo que ya tienes. Recibe regalos que realmente sumen.
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-[#57534E] sm:text-lg">
            Organiza tus colecciones de vinilos, libros, CDs, figuritas,
            videojuegos, cómics o figuras. Tus amigos y familiares con cuenta
            pueden consultar qué ediciones ya están en tu estantería y cuáles
            deseas recibir.
          </p>

          <div className="grid gap-4 pt-2 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#E7E2DA] bg-white p-4">
              <CheckCircle2 className="mb-2 h-5 w-5 text-emerald-600" />
              <h2 className="font-display text-sm font-bold text-[#1C1917]">
                Lo tengo vs. Wishlist
              </h2>
              <p className="mt-1 text-xs text-[#57534E]">
                Marca qué tienes y qué te gustaría recibir en cada colección.
              </p>
            </div>
            <div className="rounded-2xl border border-[#E7E2DA] bg-white p-4">
              <Search className="mb-2 h-5 w-5 text-[#C85A32]" />
              <h2 className="font-display text-sm font-bold text-[#1C1917]">
                Fotos automáticas
              </h2>
              <p className="mt-1 text-xs text-[#57534E]">
                Sube tu propia foto o busca al instante por marca, modelo y título.
              </p>
            </div>
            <div className="rounded-2xl border border-[#E7E2DA] bg-white p-4">
              <Users className="mb-2 h-5 w-5 text-[#1C1917]" />
              <h2 className="font-display text-sm font-bold text-[#1C1917]">
                Privado para miembros
              </h2>
              <p className="mt-1 text-xs text-[#57534E]">
                Solo usuarios registrados ven perfiles, y puedes ocultar colecciones privadas.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-3xl border border-[#E7E2DA] bg-white p-6 shadow-sm sm:p-8">
            <div className="mb-5">
              <div className="mb-2 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5EBE4] text-[#C85A32]">
                <Gift className="h-5 w-5" />
              </div>
              <h2 className="font-display text-2xl font-bold text-[#1C1917]">
                Ingresar a MyCollect
              </h2>
              <p className="mt-1 text-sm text-[#57534E]">
                Inicia sesión para administrar tus colecciones o buscar las de tus amigos.
              </p>
            </div>

            <form onSubmit={handleQuickLogin} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-[#1C1917]">
                  Email o @usuario
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="tu@email.com o usuario"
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
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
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
                Iniciar sesión
              </button>
            </form>

            <div className="mt-5 border-t border-[#EFEAE2] pt-4 text-center text-sm text-[#57534E]">
              ¿Todavía no tienes cuenta?{" "}
              <Link
                href="/register"
                className="font-semibold text-[#C85A32] hover:underline"
              >
                Regístrate gratis
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
