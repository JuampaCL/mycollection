"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  EyeOff,
  Gift,
  Loader2,
  Search,
  Sparkles,
} from "lucide-react";
import { AuthGuard } from "@/components/AuthGuard";
import { SafeImage } from "@/components/SafeImage";
import { apiRequest } from "@/lib/api";
import { getCategoryMeta } from "@/lib/categories";
import type {
  UserItemSearchResponse,
  UserProfileResponse,
} from "@/lib/types";

function UserProfileContent() {
  const { username } = useParams<{ username: string }>();

  const [profile, setProfile] = useState<UserProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [giftQuery, setGiftQuery] = useState("");
  const [giftLoading, setGiftLoading] = useState(false);
  const [giftResults, setGiftResults] = useState<UserItemSearchResponse | null>(
    null
  );

  const [activeTab, setActiveTab] = useState<"collections" | "wishlist">(
    "collections"
  );
  const [wishlistData, setWishlistData] =
    useState<UserItemSearchResponse | null>(null);
  const [wishlistLoading, setWishlistLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<UserProfileResponse>(
          `/api/v1/users/${username}`
        );
        if (active) setProfile(res);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudo cargar este perfil."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadProfile();
    return () => {
      active = false;
    };
  }, [username]);

  useEffect(() => {
    const trimmed = giftQuery.trim();
    const timer = setTimeout(async () => {
      if (!trimmed) {
        setGiftResults(null);
        return;
      }
      setGiftLoading(true);
      try {
        const res = await apiRequest<UserItemSearchResponse>(
          `/api/v1/users/${username}/items/search?q=${encodeURIComponent(trimmed)}`
        );
        setGiftResults(res);
      } finally {
        setGiftLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [giftQuery, username]);

  useEffect(() => {
    if (activeTab !== "wishlist" || wishlistData) return;
    let active = true;
    const loadWishlist = async () => {
      setWishlistLoading(true);
      try {
        const res = await apiRequest<UserItemSearchResponse>(
          `/api/v1/users/${username}/items/search?status=wishlist`
        );
        if (active) setWishlistData(res);
      } finally {
        if (active) setWishlistLoading(false);
      }
    };
    void loadWishlist();
    return () => {
      active = false;
    };
  }, [activeTab, username, wishlistData]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#C85A32]" />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-medium text-red-800">
            {error || "Usuario no encontrado."}
          </p>
          <Link
            href="/explore"
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#C85A32] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver a Explorar Personas
          </Link>
        </div>
      </div>
    );
  }

  const { user, is_self, collections } = profile;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <Link
        href="/explore"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#57534E] hover:text-[#1C1917]"
      >
        <ArrowLeft className="h-4 w-4" />
        Explorar otras personas
      </Link>

      <div className="rounded-3xl border border-[#E7E2DA] bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full border border-[#E7E2DA] bg-[#F5EBE4]">
              {user.avatar_url ? (
                <SafeImage src={user.avatar_url} alt={user.display_name} />
              ) : (
                <div className="flex h-full w-full items-center justify-center font-display text-2xl font-bold text-[#C85A32]">
                  {user.display_name.slice(0, 1).toUpperCase()}
                </div>
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-2xl font-bold text-[#1C1917]">
                  {user.display_name}
                </h1>
                {is_self && (
                  <span className="rounded-full bg-[#EFEAE2] px-2.5 py-0.5 text-xs font-semibold text-[#57534E]">
                    Tu perfil
                  </span>
                )}
              </div>
              <p className="text-sm text-[#78716C]">@{user.username}</p>
              {user.bio && (
                <p className="mt-1.5 max-w-2xl text-sm text-[#57534E]">
                  {user.bio}
                </p>
              )}
            </div>
          </div>

          <div className="flex gap-3 text-center text-xs">
            <div className="rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] px-4 py-2.5">
              <p className="font-display text-lg font-bold text-[#1C1917]">
                {user.visible_collections_count}
              </p>
              <p className="text-[#57534E]">Colecciones</p>
            </div>
            <div className="rounded-xl border border-[#EFEAE2] bg-emerald-50/70 px-4 py-2.5">
              <p className="font-display text-lg font-bold text-emerald-800">
                {user.owned_items_count}
              </p>
              <p className="text-emerald-800">Ya tiene</p>
            </div>
            <div className="rounded-xl border border-[#EFEAE2] bg-amber-50/70 px-4 py-2.5">
              <p className="font-display text-lg font-bold text-amber-800">
                {user.wishlist_items_count}
              </p>
              <p className="text-amber-800">Wishlist</p>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border-2 border-[#C85A32]/25 bg-gradient-to-br from-[#FFF9F5] to-white p-5 sm:p-6">
        <div className="flex items-center gap-2 text-sm font-bold text-[#C85A32]">
          <Sparkles className="h-4 w-4" />
          Buscador Anti-Regalos Repetidos
        </div>
        <h2 className="mt-1 font-display text-xl font-bold text-[#1C1917]">
          ¿Pensando en hacerle un regalo a {user.display_name}? Verifica antes
          si ya lo tiene
        </h2>
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
          <input
            type="text"
            value={giftQuery}
            onChange={(e) => setGiftQuery(e.target.value)}
            placeholder="Escribe un título, artista, autor, marca o juego (ej. Pink Floyd, Dune, Zelda)..."
            className="w-full rounded-xl border border-[#E7E2DA] bg-white py-3 pl-10 pr-4 text-sm shadow-xs focus:border-[#C85A32] focus:outline-none"
          />
        </div>

        {giftLoading && (
          <div className="mt-4 flex items-center gap-2 text-xs text-[#57534E]">
            <Loader2 className="h-4 w-4 animate-spin text-[#C85A32]" />
            Buscando en todas sus colecciones...
          </div>
        )}

        {!giftLoading && giftResults && (
          <div className="mt-4 space-y-2">
            {giftResults.total === 0 ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-sm text-emerald-900">
                No encontramos <strong>&ldquo;{giftResults.query}&rdquo;</strong>{" "}
                registrado en sus colecciones visibles. ¡Probablemente no lo
                tenga repetido!
              </div>
            ) : (
              <>
                <p className="text-xs font-semibold text-[#57534E]">
                  {giftResults.total} coincidencia(s) encontrada(s):
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {giftResults.results.map((hit) => (
                    <Link
                      key={hit.item.id}
                      href={`/collections/${hit.collection_id}`}
                      className="flex items-center gap-3 rounded-xl border border-[#E7E2DA] bg-white p-3 transition hover:border-[#C85A32]"
                    >
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[#F3EFE8]">
                        <SafeImage
                          src={hit.item.image_url}
                          alt={hit.item.title}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              hit.item.status === "owned"
                                ? "bg-emerald-100 text-emerald-900"
                                : "bg-amber-100 text-amber-900"
                            }`}
                          >
                            {hit.item.status === "owned" ? (
                              <>
                                <CheckCircle2 className="h-3 w-3" />
                                Ya lo tiene
                              </>
                            ) : (
                              <>
                                <Gift className="h-3 w-3" />
                                Lo quiere (Wishlist)
                              </>
                            )}
                          </span>
                          <span className="truncate text-[11px] text-[#78716C]">
                            en {hit.collection_name}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate font-display text-sm font-bold text-[#1C1917]">
                          {hit.item.title}
                        </p>
                        {(hit.item.creator || hit.item.model_or_edition) && (
                          <p className="truncate text-xs text-[#57534E]">
                            {[hit.item.creator, hit.item.model_or_edition]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <div className="flex gap-2 border-b border-[#E7E2DA] pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("collections")}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === "collections"
              ? "bg-[#1C1917] text-white"
              : "text-[#57534E] hover:bg-[#EFEAE2]"
          }`}
        >
          Colecciones ({collections.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("wishlist")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === "wishlist"
              ? "bg-amber-600 text-white"
              : "text-[#57534E] hover:bg-[#EFEAE2]"
          }`}
        >
          <Gift className="h-4 w-4" />
          Wishlist ({user.wishlist_items_count})
        </button>
      </div>

      {activeTab === "collections" ? (
        collections.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D6CFC5] bg-white p-10 text-center text-sm text-[#57534E]">
            Este usuario todavía no tiene colecciones visibles.
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {collections.map((col) => {
              const catMeta = getCategoryMeta(
                col.category,
                col.custom_category_label
              );
              const hero = col.cover_image_url || col.preview_images[0] || null;
              return (
                <Link
                  key={col.id}
                  href={`/collections/${col.id}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[#E7E2DA] bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-[#C85A32] hover:shadow-md"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F3EFE8]">
                    <SafeImage
                      src={hero}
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
                        {col.owned_count} ya tiene
                      </span>
                      <span className="text-amber-700">
                        {col.wishlist_count} wishlist
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )
      ) : wishlistLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-[#C85A32]" />
        </div>
      ) : !wishlistData || wishlistData.results.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D6CFC5] bg-white p-10 text-center text-sm text-[#57534E]">
          Todavía no agregó ítems a su lista de deseos (Wishlist).
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {wishlistData.results.map((hit) => (
            <Link
              key={hit.item.id}
              href={`/collections/${hit.collection_id}`}
              className="flex items-center gap-3.5 rounded-2xl border border-[#E7E2DA] bg-white p-3.5 transition hover:border-amber-500"
            >
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#F3EFE8]">
                <SafeImage
                  src={hit.item.image_url}
                  alt={hit.item.title}
                  fallbackText={hit.item.title}
                />
              </div>
              <div className="min-w-0 flex-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                  <Gift className="h-3 w-3" />
                  Wishlist · {hit.collection_name}
                </span>
                <h3 className="mt-1 truncate font-display text-sm font-bold text-[#1C1917]">
                  {hit.item.title}
                </h3>
                {(hit.item.creator || hit.item.model_or_edition) && (
                  <p className="truncate text-xs text-[#57534E]">
                    {[hit.item.creator, hit.item.model_or_edition]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function UserProfilePage() {
  return (
    <AuthGuard>
      <UserProfileContent />
    </AuthGuard>
  );
}
