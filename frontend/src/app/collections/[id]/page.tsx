"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  EyeOff,
  Gift,
  LayoutGrid,
  List,
  Loader2,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { AuthGuard } from "@/components/AuthGuard";
import { CollectionModal } from "@/components/CollectionModal";
import { ItemDetailModal } from "@/components/ItemDetailModal";
import { ItemModal } from "@/components/ItemModal";
import { SafeImage } from "@/components/SafeImage";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/lib/api";
import { getCategoryMeta } from "@/lib/categories";
import type {
  Collection,
  CollectionItemsResponse,
  Item,
} from "@/lib/types";

function CollectionDetailContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const [collection, setCollection] = useState<Collection | null>(null);
  const [itemsPayload, setItemsPayload] =
    useState<CollectionItemsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "owned" | "wishlist">("");
  const [selectedTag, setSelectedTag] = useState<string>("");
  const [sort, setSort] = useState<"newest" | "oldest" | "title_asc" | "year_desc">(
    "newest"
  );
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const [showEditCollection, setShowEditCollection] = useState(false);
  const [showItemModal, setShowItemModal] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [detailItem, setDetailItem] = useState<Item | null>(null);

  const fetchCollection = useCallback(async () => {
    const col = await apiRequest<Collection>(`/api/v1/collections/${id}`);
    setCollection(col);
    return col;
  }, [id]);

  const fetchItems = useCallback(async () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    if (statusFilter) params.set("status", statusFilter);
    if (selectedTag) params.set("tag", selectedTag);
    params.set("sort", sort);

    const res = await apiRequest<CollectionItemsResponse>(
      `/api/v1/collections/${id}/items?${params.toString()}`
    );
    setItemsPayload(res);
  }, [id, search, statusFilter, selectedTag, sort]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      setLoading(true);
      setError(null);
      try {
        await fetchCollection();
        await fetchItems();
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudo cargar la colección."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [fetchCollection, fetchItems]);

  const isOwner = Boolean(
    user && collection && collection.owner_id === user.id
  );

  const handleDeleteCollection = async () => {
    if (!collection) return;
    if (
      !window.confirm(
        `¿Seguro que quieres eliminar la colección "${collection.name}" y todos sus ítems?`
      )
    ) {
      return;
    }
    try {
      await apiRequest(`/api/v1/collections/${collection.id}`, {
        method: "DELETE",
      });
      router.push("/dashboard");
    } catch (err) {
      alert(err instanceof Error ? err.message : "No se pudo eliminar.");
    }
  };

  const handleToggleItemStatus = async (item: Item) => {
    const nextStatus = item.status === "owned" ? "wishlist" : "owned";
    try {
      const updated = await apiRequest<Item>(`/api/v1/items/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      if (detailItem?.id === updated.id) {
        setDetailItem(updated);
      }
      await Promise.all([fetchCollection(), fetchItems()]);
    } catch (err) {
      alert(err instanceof Error ? err.message : "No se pudo actualizar.");
    }
  };

  const handleDeleteItem = async (item: Item) => {
    if (!window.confirm(`¿Eliminar "${item.title}" de esta colección?`)) {
      return;
    }
    try {
      await apiRequest(`/api/v1/items/${item.id}`, { method: "DELETE" });
      if (detailItem?.id === item.id) {
        setDetailItem(null);
      }
      await Promise.all([fetchCollection(), fetchItems()]);
    } catch (err) {
      alert(err instanceof Error ? err.message : "No se pudo eliminar.");
    }
  };

  if (loading && !collection) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#C85A32]" />
      </div>
    );
  }

  if (error || !collection) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-medium text-red-800">
            {error || "Colección no encontrada."}
          </p>
          <Link
            href="/dashboard"
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#C85A32] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver a mis colecciones
          </Link>
        </div>
      </div>
    );
  }

  const catMeta = getCategoryMeta(
    collection.category,
    collection.custom_category_label
  );
  const items = itemsPayload?.items ?? [];
  const counts = itemsPayload?.counts ?? {
    total: collection.total_items,
    owned: collection.owned_count,
    wishlist: collection.wishlist_count,
  };
  const availableTags = itemsPayload?.available_tags ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <Link
          href={
            isOwner
              ? "/dashboard"
              : `/users/${collection.owner?.username ?? ""}`
          }
          className="inline-flex items-center gap-1.5 font-medium text-[#57534E] hover:text-[#1C1917]"
        >
          <ArrowLeft className="h-4 w-4" />
          {isOwner
            ? "Volver a Mis Colecciones"
            : `Volver al perfil de @${collection.owner?.username ?? ""}`}
        </Link>

        {!isOwner && collection.owner && (
          <div className="rounded-full border border-[#E7E2DA] bg-white px-3 py-1 text-xs text-[#57534E]">
            Colección de{" "}
            <Link
              href={`/users/${collection.owner.username}`}
              className="font-semibold text-[#C85A32] hover:underline"
            >
              {collection.owner.display_name} (@{collection.owner.username})
            </Link>
          </div>
        )}
      </div>

      <div className="rounded-3xl border border-[#E7E2DA] bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
          <div className="flex gap-4">
            {collection.cover_image_url && (
              <div className="hidden h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-[#E7E2DA] sm:block">
                <SafeImage
                  src={collection.cover_image_url}
                  alt={collection.name}
                />
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${catMeta.badgeClass}`}
                >
                  {catMeta.displayLabel}
                </span>
                {collection.is_private && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#1C1917] px-2.5 py-0.5 text-xs font-semibold text-white">
                    <EyeOff className="h-3 w-3" />
                    Privada (solo tú)
                  </span>
                )}
              </div>
              <h1 className="mt-2 font-display text-2xl font-bold text-[#1C1917] sm:text-3xl">
                {collection.name}
              </h1>
              {collection.description && (
                <p className="mt-1 max-w-2xl text-sm text-[#57534E]">
                  {collection.description}
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold">
                <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-800">
                  {counts.owned} ya los tiene
                </span>
                <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-amber-800">
                  {counts.wishlist} en wishlist
                </span>
                <span className="rounded-lg bg-[#FAF8F5] px-2.5 py-1 text-[#57534E]">
                  {counts.total} ítems totales
                </span>
              </div>
            </div>
          </div>

          {isOwner && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setShowItemModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#C85A32] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#AE4924]"
              >
                <Plus className="h-4 w-4" />
                Agregar ítem
              </button>
              <button
                type="button"
                onClick={() => setShowEditCollection(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E2DA] bg-white px-3.5 py-2.5 text-sm font-medium text-[#1C1917] hover:bg-[#FAF8F5]"
              >
                <Edit3 className="h-4 w-4" />
                Editar
              </button>
              <button
                type="button"
                onClick={handleDeleteCollection}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50"
                title="Eliminar colección"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-[#E7E2DA] bg-white p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 md:max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Buscar en esta colección (${catMeta.creatorLabel.toLowerCase()}, título, marca, notas...)`}
              className="w-full rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] py-2 pl-10 pr-3.5 text-sm focus:border-[#C85A32] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setStatusFilter("")}
                className={`rounded-lg px-2.5 py-1.5 ${
                  statusFilter === ""
                    ? "bg-white text-[#1C1917] shadow-xs"
                    : "text-[#57534E]"
                }`}
              >
                Todos
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("owned")}
                className={`rounded-lg px-2.5 py-1.5 ${
                  statusFilter === "owned"
                    ? "bg-emerald-600 text-white"
                    : "text-[#57534E]"
                }`}
              >
                Lo tengo
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("wishlist")}
                className={`rounded-lg px-2.5 py-1.5 ${
                  statusFilter === "wishlist"
                    ? "bg-amber-600 text-white"
                    : "text-[#57534E]"
                }`}
              >
                Wishlist
              </button>
            </div>

            <select
              value={sort}
              onChange={(e) =>
                setSort(
                  e.target.value as
                    | "newest"
                    | "oldest"
                    | "title_asc"
                    | "year_desc"
                )
              }
              className="rounded-xl border border-[#E7E2DA] bg-white px-3 py-2 text-xs font-medium text-[#1C1917] focus:border-[#C85A32] focus:outline-none"
            >
              <option value="newest">Más recientes</option>
              <option value="oldest">Más antiguos</option>
              <option value="title_asc">Título (A-Z)</option>
              <option value="year_desc">Año (mayor a menor)</option>
            </select>

            <div className="flex rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-1">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`rounded-lg p-1.5 ${
                  viewMode === "grid" ? "bg-white shadow-xs" : "text-[#57534E]"
                }`}
                aria-label="Vista grilla"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`rounded-lg p-1.5 ${
                  viewMode === "list" ? "bg-white shadow-xs" : "text-[#57534E]"
                }`}
                aria-label="Vista lista"
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {availableTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-[#EFEAE2] pt-3">
            <span className="mr-1 text-xs font-medium text-[#78716C]">
              Etiquetas:
            </span>
            <button
              type="button"
              onClick={() => setSelectedTag("")}
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                selectedTag === ""
                  ? "bg-[#1C1917] text-white"
                  : "bg-[#FAF8F5] text-[#57534E] hover:bg-[#EFEAE2]"
              }`}
            >
              Todas
            </button>
            {availableTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() =>
                  setSelectedTag((prev) => (prev === tag ? "" : tag))
                }
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  selectedTag.toLowerCase() === tag.toLowerCase()
                    ? "bg-[#C85A32] text-white"
                    : "bg-[#FAF8F5] text-[#57534E] hover:bg-[#EFEAE2]"
                }`}
              >
                #{tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#D6CFC5] bg-white p-10 text-center">
          <p className="font-display text-lg font-bold text-[#1C1917]">
            {counts.total === 0
              ? "Esta colección todavía no tiene ítems"
              : "No hay ítems que coincidan con tu búsqueda"}
          </p>
          <p className="mt-1 text-sm text-[#57534E]">
            {counts.total === 0 && isOwner
              ? "Agrega tu primer elemento subiendo una foto o buscando su imagen automáticamente."
              : "Prueba cambiar los filtros o limpiar el texto de búsqueda."}
          </p>
          {counts.total === 0 && isOwner && (
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setShowItemModal(true);
              }}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#C85A32] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#AE4924]"
            >
              <Plus className="h-4 w-4" />
              Agregar primer ítem
            </button>
          )}
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {items.map((item) => (
            <div
              key={item.id}
              onClick={() => setDetailItem(item)}
              className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#E7E2DA] bg-white transition hover:-translate-y-0.5 hover:border-[#C85A32] hover:shadow-md"
            >
              <div className="relative aspect-square w-full overflow-hidden bg-[#F3EFE8]">
                <SafeImage
                  src={item.image_url}
                  alt={item.title}
                  fallbackText={item.title}
                />
                <span
                  className={`absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-xs ${
                    item.status === "owned"
                      ? "bg-emerald-600 text-white"
                      : "bg-amber-500 text-white"
                  }`}
                >
                  {item.status === "owned" ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" />
                      Lo tengo
                    </>
                  ) : (
                    <>
                      <Gift className="h-3 w-3" />
                      Wishlist
                    </>
                  )}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-3.5">
                <div>
                  <h3 className="line-clamp-2 font-display text-sm font-bold text-[#1C1917] group-hover:text-[#C85A32]">
                    {item.title}
                  </h3>
                  {item.creator && (
                    <p className="mt-0.5 truncate text-xs text-[#57534E]">
                      {item.creator}
                    </p>
                  )}
                  {(item.brand || item.model_or_edition) && (
                    <p className="mt-0.5 truncate text-[11px] text-[#78716C]">
                      {[item.brand, item.model_or_edition]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </div>

                {item.tags.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {item.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-[#FAF8F5] px-2 py-0.5 text-[10px] font-medium text-[#57534E]"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="divide-y divide-[#EFEAE2] overflow-hidden rounded-2xl border border-[#E7E2DA] bg-white">
          {items.map((item) => (
            <div
              key={item.id}
              onClick={() => setDetailItem(item)}
              className="flex cursor-pointer items-center gap-4 p-3.5 transition hover:bg-[#FAF8F5]"
            >
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-[#E7E2DA] bg-[#F3EFE8]">
                <SafeImage src={item.image_url} alt={item.title} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-sm font-bold text-[#1C1917]">
                    {item.title}
                  </h3>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      item.status === "owned"
                        ? "bg-emerald-100 text-emerald-900"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {item.status === "owned" ? "Lo tengo" : "Wishlist"}
                  </span>
                </div>
                <p className="truncate text-xs text-[#57534E]">
                  {[
                    item.creator,
                    item.brand,
                    item.model_or_edition,
                    item.release_year,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Sin detalles extra"}
                </p>
              </div>
              {isOwner && (
                <div
                  className="flex items-center gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setEditingItem(item);
                      setShowItemModal(true);
                    }}
                    className="rounded-lg p-2 text-[#57534E] hover:bg-[#EFEAE2]"
                    title="Editar"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteItem(item)}
                    className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                    title="Eliminar"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showEditCollection && collection && (
        <CollectionModal
          collection={collection}
          onClose={() => setShowEditCollection(false)}
          onSaved={(updated) => {
            setCollection(updated);
            setShowEditCollection(false);
          }}
        />
      )}

      {showItemModal && collection && (
        <ItemModal
          collectionId={collection.id}
          category={collection.category}
          item={editingItem}
          onClose={() => {
            setShowItemModal(false);
            setEditingItem(null);
          }}
          onSaved={async () => {
            setShowItemModal(false);
            setEditingItem(null);
            await Promise.all([fetchCollection(), fetchItems()]);
          }}
        />
      )}

      {detailItem && collection && (
        <ItemDetailModal
          item={detailItem}
          category={collection.category}
          isOwner={isOwner}
          onClose={() => setDetailItem(null)}
          onEdit={(item) => {
            setDetailItem(null);
            setEditingItem(item);
            setShowItemModal(true);
          }}
          onDelete={(item) => void handleDeleteItem(item)}
          onToggleStatus={(item) => void handleToggleItemStatus(item)}
        />
      )}
    </div>
  );
}

export default function CollectionDetailPage() {
  return (
    <AuthGuard>
      <CollectionDetailContent />
    </AuthGuard>
  );
}
