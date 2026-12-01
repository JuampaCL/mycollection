"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  EyeOff,
  FolderHeart,
  Gift,
  Loader2,
  Plus,
  Search,
} from "lucide-react";
import { AuthGuard } from "@/components/AuthGuard";
import { CollectionModal } from "@/components/CollectionModal";
import { SafeImage } from "@/components/SafeImage";
import { apiRequest } from "@/lib/api";
import { CATEGORIES, getCategoryMeta } from "@/lib/categories";
import type { Collection } from "@/lib/types";

function DashboardContent() {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [showCreateModal, setShowCreateModal] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest<Collection[]>("/api/v1/collections/mine")
      .then((data) => {
        if (active) {
          setCollections(data);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudieron cargar tus colecciones."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    return collections.reduce(
      (acc, col) => {
        acc.totalCollections += 1;
        acc.owned += col.owned_count;
        acc.wishlist += col.wishlist_count;
        return acc;
      },
      { totalCollections: 0, owned: 0, wishlist: 0 }
    );
  }, [collections]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return collections.filter((col) => {
      if (selectedCategory !== "all" && col.category !== selectedCategory) {
        return false;
      }
      if (q) {
        const matches =
          col.name.toLowerCase().includes(q) ||
          (col.description?.toLowerCase().includes(q) ?? false) ||
          (col.custom_category_label?.toLowerCase().includes(q) ?? false);
        if (!matches) return false;
      }
      return true;
    });
  }, [collections, selectedCategory, search]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#1C1917]">
            Mis Colecciones
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Organiza tus colecciones y elige cuáles pueden ver otros usuarios registrados.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#C85A32] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#AE4924]"
        >
          <Plus className="h-4 w-4" />
          Nueva colección
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E7E2DA] bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#57534E]">
            <FolderHeart className="h-4 w-4 text-[#C85A32]" />
            Colecciones
          </div>
          <p className="mt-1 font-display text-2xl font-bold text-[#1C1917]">
            {stats.totalCollections}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E7E2DA] bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#57534E]">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Ítems que ya tengo
          </div>
          <p className="mt-1 font-display text-2xl font-bold text-[#1C1917]">
            {stats.owned}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E7E2DA] bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#57534E]">
            <Gift className="h-4 w-4 text-amber-600" />
            En mi Wishlist
          </div>
          <p className="mt-1 font-display text-2xl font-bold text-[#1C1917]">
            {stats.wishlist}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar colección..."
            className="w-full rounded-xl border border-[#E7E2DA] bg-white py-2 pl-10 pr-3.5 text-sm focus:border-[#C85A32] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              selectedCategory === "all"
                ? "bg-[#1C1917] text-white"
                : "border border-[#E7E2DA] bg-white text-[#57534E] hover:bg-[#FAF8F5]"
            }`}
          >
            Todas
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              type="button"
              onClick={() => setSelectedCategory(cat.value)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                selectedCategory === cat.value
                  ? "bg-[#C85A32] text-white"
                  : "border border-[#E7E2DA] bg-white text-[#57534E] hover:bg-[#FAF8F5]"
              }`}
            >
              {cat.shortLabel}
            </button>
          ))}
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
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#D6CFC5] bg-white p-10 text-center">
          <FolderHeart className="mx-auto mb-3 h-10 w-10 text-[#C85A32]" />
          <h2 className="font-display text-lg font-bold text-[#1C1917]">
            {collections.length === 0
              ? "Todavía no creaste ninguna colección"
              : "No hay colecciones que coincidan con el filtro"}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#57534E]">
            {collections.length === 0
              ? "Crea tu primera colección (por ejemplo Vinilos, Libros o Videojuegos) y empieza a cargar lo que ya tienes."
              : "Prueba limpiar el buscador o seleccionar otra categoría."}
          </p>
          {collections.length === 0 && (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#C85A32] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#AE4924]"
            >
              <Plus className="h-4 w-4" />
              Crear primera colección
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((col) => {
            const catMeta = getCategoryMeta(col.category, col.custom_category_label);
            const heroImg = col.cover_image_url || col.preview_images[0] || null;
            return (
              <Link
                key={col.id}
                href={`/collections/${col.id}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[#E7E2DA] bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-[#C85A32] hover:shadow-md"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F3EFE8]">
                  <SafeImage
                    src={heroImg}
                    alt={col.name}
                    fallbackText={catMeta.displayLabel}
                  />
                  <div className="absolute left-3 top-3 flex items-center gap-1.5">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${catMeta.badgeClass}`}
                    >
                      {catMeta.displayLabel}
                    </span>
                    {col.is_private && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#1C1917]/85 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        <EyeOff className="h-3 w-3" />
                        Privada
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#1C1917] group-hover:text-[#C85A32]">
                      {col.name}
                    </h3>
                    {col.description && (
                      <p className="mt-1 line-clamp-2 text-xs text-[#57534E]">
                        {col.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#EFEAE2] pt-3 text-xs font-medium">
                    <span className="text-emerald-700">
                      {col.owned_count} tengo
                    </span>
                    <span className="text-amber-700">
                      {col.wishlist_count} wishlist
                    </span>
                    <span className="text-[#78716C]">
                      {col.total_items} total
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {showCreateModal && (
        <CollectionModal
          onClose={() => setShowCreateModal(false)}
          onSaved={(created) => {
            setCollections((prev) => [created, ...prev]);
            setShowCreateModal(false);
          }}
        />
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AuthGuard>
      <DashboardContent />
    </AuthGuard>
  );
}
