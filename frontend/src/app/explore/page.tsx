"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, Search, Users } from "lucide-react";
import { AuthGuard } from "@/components/AuthGuard";
import { SafeImage } from "@/components/SafeImage";
import { apiRequest } from "@/lib/api";
import { getCategoryMeta } from "@/lib/categories";
import type { UserDirectoryEntry } from "@/lib/types";

function ExploreContent() {
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<UserDirectoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        const data = await apiRequest<UserDirectoryEntry[]>(
          `/api/v1/users?${params.toString()}`
        );
        setUsers(data);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "No se pudo cargar el directorio de usuarios."
        );
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#1C1917]">
            Explorar Personas
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Busca a un amigo o familiar registrado para ver sus colecciones y
            evitar regalos repetidos.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nombre o @usuario..."
            className="w-full rounded-xl border border-[#E7E2DA] bg-white py-2.5 pl-10 pr-3.5 text-sm focus:border-[#C85A32] focus:outline-none"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-[#C85A32]" />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          {error}
        </div>
      ) : users.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#D6CFC5] bg-white p-10 text-center">
          <Users className="mx-auto mb-3 h-10 w-10 text-[#C85A32]" />
          <h2 className="font-display text-lg font-bold text-[#1C1917]">
            No encontramos usuarios con ese criterio
          </h2>
          <p className="mt-1 text-sm text-[#57534E]">
            Prueba buscar con otro nombre o @usuario.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {users.map((entry) => (
            <Link
              key={entry.id}
              href={`/users/${entry.username}`}
              className="group flex flex-col justify-between rounded-2xl border border-[#E7E2DA] bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-[#C85A32] hover:shadow-md"
            >
              <div>
                <div className="flex items-center gap-3.5">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full border border-[#E7E2DA] bg-[#F5EBE4]">
                    {entry.avatar_url ? (
                      <SafeImage
                        src={entry.avatar_url}
                        alt={entry.display_name}
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-display text-lg font-bold text-[#C85A32]">
                        {entry.display_name.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-base font-bold text-[#1C1917] group-hover:text-[#C85A32]">
                      {entry.display_name}
                    </h2>
                    <p className="truncate text-xs text-[#78716C]">
                      @{entry.username}
                    </p>
                  </div>
                </div>

                {entry.bio && (
                  <p className="mt-3 line-clamp-2 text-xs text-[#57534E]">
                    {entry.bio}
                  </p>
                )}

                {entry.categories.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {entry.categories.slice(0, 4).map((cat) => {
                      const meta = getCategoryMeta(cat);
                      return (
                        <span
                          key={cat}
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                        >
                          {meta.shortLabel}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#EFEAE2] pt-3 text-xs">
                <span className="text-[#57534E]">
                  <strong className="text-[#1C1917]">
                    {entry.visible_collections_count}
                  </strong>{" "}
                  colecciones ·{" "}
                  <strong className="text-emerald-700">
                    {entry.owned_items_count}
                  </strong>{" "}
                  tiene ·{" "}
                  <strong className="text-amber-700">
                    {entry.wishlist_items_count}
                  </strong>{" "}
                  quiere
                </span>
                <ArrowRight className="h-4 w-4 text-[#C85A32] transition group-hover:translate-x-0.5" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ExplorePage() {
  return (
    <AuthGuard>
      <ExploreContent />
    </AuthGuard>
  );
}
