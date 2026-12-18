"use client";

import React, { useMemo, useState } from "react";
import { Check, Gift, Loader2, Plus, X } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { CONDITION_OPTIONS, getCategoryMeta } from "@/lib/categories";
import type {
  CollectionCategory,
  ImageSourceType,
  Item,
  ItemStatus,
} from "@/lib/types";
import { ImagePicker } from "@/components/ImagePicker";
import { CatalogAutocomplete } from "@/components/CatalogAutocomplete";
import { getCatalogProvider, type CatalogSuggestion } from "@/lib/catalog";

const CATALOG_IMAGE_HOSTS = [
  "https://covers.openlibrary.org/",
  "https://coverartarchive.org/",
  "https://commons.wikimedia.org/",
];

/** Comprueba que una imagen remota cargue (p. ej. portadas que pueden no existir). */
function imageExists(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

interface ItemModalProps {
  collectionId: string;
  category: CollectionCategory;
  item?: Item | null;
  onClose: () => void;
  onSaved: (item: Item) => void;
}

export function ItemModal({
  collectionId,
  category,
  item,
  onClose,
  onSaved,
}: ItemModalProps) {
  const isEditing = Boolean(item);
  const catMeta = getCategoryMeta(category);
  const catalog = useMemo(() => getCatalogProvider(category), [category]);

  const [title, setTitle] = useState(item?.title ?? "");
  const [status, setStatus] = useState<ItemStatus>(item?.status ?? "owned");
  const [creator, setCreator] = useState(item?.creator ?? "");
  const [brand, setBrand] = useState(item?.brand ?? "");
  const [modelOrEdition, setModelOrEdition] = useState(
    item?.model_or_edition ?? ""
  );
  const [releaseYear, setReleaseYear] = useState(
    item?.release_year ? String(item.release_year) : ""
  );
  const [condition, setCondition] = useState(item?.condition ?? "");
  const [tags, setTags] = useState<string[]>(item?.tags ?? []);
  const [tagDraft, setTagDraft] = useState("");
  const [extraAttributes, setExtraAttributes] = useState<Record<string, string>>(
    item?.extra_attributes ?? {}
  );
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [imageUrl, setImageUrl] = useState(item?.image_url ?? "");
  const [imageSource, setImageSource] = useState<ImageSourceType>(
    item?.image_source ?? "none"
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Al elegir una sugerencia del catálogo rellenamos solo los datos que
  // vengan; el resto se mantiene y todo sigue siendo editable.
  const applySuggestion = (suggestion: CatalogSuggestion) => {
    setTitle(suggestion.title.slice(0, 200));
    if (suggestion.creator) setCreator(suggestion.creator.slice(0, 160));
    if (suggestion.brand) setBrand(suggestion.brand.slice(0, 120));
    if (suggestion.model) setModelOrEdition(suggestion.model.slice(0, 160));
    if (suggestion.year && suggestion.year >= 1800 && suggestion.year <= 2100) {
      setReleaseYear(String(suggestion.year));
    }
    const knownKeys = new Set(catMeta.extraFields.map((f) => f.key));
    const extras = Object.entries(suggestion.extra).filter(([k]) => knownKeys.has(k));
    if (extras.length) {
      setExtraAttributes((prev) => ({ ...prev, ...Object.fromEntries(extras) }));
    }

    // La portada se usa si no había imagen o si venía de otra sugerencia.
    const coverFromCatalog = CATALOG_IMAGE_HOSTS.some((h) => imageUrl.startsWith(h));
    const cover = suggestion.coverUrl;
    if (!cover || (imageUrl.trim() && !coverFromCatalog)) return;
    const applyCover = () => {
      setImageUrl(cover);
      setImageSource("url");
    };
    if (suggestion.coverUnverified) {
      imageExists(cover).then((ok) => ok && applyCover());
    } else {
      applyCover();
    }
  };

  const addTag = () => {
    const cleaned = tagDraft.trim();
    if (!cleaned) return;
    if (!tags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      setTags((prev) => [...prev, cleaned]);
    }
    setTagDraft("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("El título del ítem es obligatorio.");
      return;
    }

    const parsedYear = releaseYear.trim() ? Number(releaseYear.trim()) : null;
    if (
      parsedYear !== null &&
      (Number.isNaN(parsedYear) || parsedYear < 1800 || parsedYear > 2100)
    ) {
      setError("Ingresa un año válido entre 1800 y 2100.");
      return;
    }

    const cleanedExtras: Record<string, string> = {};
    for (const [k, v] of Object.entries(extraAttributes)) {
      if (v.trim()) {
        cleanedExtras[k] = v.trim();
      }
    }

    setError(null);
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        status,
        creator: creator.trim() || null,
        brand: brand.trim() || null,
        model_or_edition: modelOrEdition.trim() || null,
        release_year: parsedYear,
        condition: condition || null,
        tags,
        extra_attributes: cleanedExtras,
        notes: notes.trim() || null,
        image_url: imageUrl.trim() || null,
        image_source: imageUrl.trim() ? imageSource : "none",
      };

      const saved = isEditing
        ? await apiRequest<Item>(`/api/v1/items/${item!.id}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
          })
        : await apiRequest<Item>(
            `/api/v1/collections/${collectionId}/items`,
            {
              method: "POST",
              body: JSON.stringify(payload),
            }
          );

      onSaved(saved);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo guardar el ítem."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E7E2DA] bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-[#1C1917]">
            {isEditing ? "Editar ítem" : "Agregar ítem a la colección"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#57534E] hover:bg-[#FAF8F5]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setStatus("owned")}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                status === "owned"
                  ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                  : "border-[#E7E2DA] bg-white text-[#57534E] hover:bg-[#FAF8F5]"
              }`}
            >
              <Check className="h-4 w-4" />
              Lo tengo
            </button>
            <button
              type="button"
              onClick={() => setStatus("wishlist")}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                status === "wishlist"
                  ? "border-amber-600 bg-amber-50 text-amber-900"
                  : "border-[#E7E2DA] bg-white text-[#57534E] hover:bg-[#FAF8F5]"
              }`}
            >
              <Gift className="h-4 w-4" />
              Lo quiero (Wishlist)
            </button>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#1C1917]">
              Título / Nombre *
            </label>
            {catalog ? (
              <CatalogAutocomplete
                provider={catalog}
                value={title}
                onChange={setTitle}
                onSelect={applySuggestion}
                placeholder={catMeta.titlePlaceholder}
                className="w-full rounded-xl border border-[#E7E2DA] px-3.5 py-2.5 pr-9 text-sm focus:border-[#C85A32] focus:outline-none"
              />
            ) : (
              <input
                type="text"
                required
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={catMeta.titlePlaceholder}
                className="w-full rounded-xl border border-[#E7E2DA] px-3.5 py-2.5 text-sm focus:border-[#C85A32] focus:outline-none"
              />
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-[#1C1917]">
                {catMeta.creatorLabel}
              </label>
              <input
                type="text"
                maxLength={160}
                value={creator}
                onChange={(e) => setCreator(e.target.value)}
                placeholder={catMeta.creatorPlaceholder}
                className="w-full rounded-xl border border-[#E7E2DA] px-3.5 py-2 text-sm focus:border-[#C85A32] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-[#1C1917]">
                {catMeta.brandLabel}
              </label>
              <input
                type="text"
                maxLength={120}
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder={catMeta.brandPlaceholder}
                className="w-full rounded-xl border border-[#E7E2DA] px-3.5 py-2 text-sm focus:border-[#C85A32] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-[#1C1917]">
                {catMeta.modelLabel}
              </label>
              <input
                type="text"
                maxLength={160}
                value={modelOrEdition}
                onChange={(e) => setModelOrEdition(e.target.value)}
                placeholder={catMeta.modelPlaceholder}
                className="w-full rounded-xl border border-[#E7E2DA] px-3.5 py-2 text-sm focus:border-[#C85A32] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-[#1C1917]">
                  Año
                </label>
                <input
                  type="number"
                  min={1800}
                  max={2100}
                  value={releaseYear}
                  onChange={(e) => setReleaseYear(e.target.value)}
                  placeholder="Ej. 1983"
                  className="w-full rounded-xl border border-[#E7E2DA] px-3 py-2 text-sm focus:border-[#C85A32] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-[#1C1917]">
                  Estado físico
                </label>
                <select
                  value={condition}
                  onChange={(e) => setCondition(e.target.value)}
                  className="w-full rounded-xl border border-[#E7E2DA] bg-white px-2.5 py-2 text-sm focus:border-[#C85A32] focus:outline-none"
                >
                  {CONDITION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {catMeta.extraFields.length > 0 && (
            <div className="grid gap-3 rounded-xl border border-[#EFEAE2] bg-[#FAF8F5] p-3 sm:grid-cols-2">
              {catMeta.extraFields.map((field) => (
                <div key={field.key}>
                  <label className="mb-1 block text-xs font-medium text-[#57534E]">
                    {field.label}
                  </label>
                  <input
                    type="text"
                    value={extraAttributes[field.key] ?? ""}
                    onChange={(e) =>
                      setExtraAttributes((prev) => ({
                        ...prev,
                        [field.key]: e.target.value,
                      }))
                    }
                    placeholder={field.placeholder}
                    className="w-full rounded-lg border border-[#E7E2DA] bg-white px-3 py-1.5 text-sm focus:border-[#C85A32] focus:outline-none"
                  />
                </div>
              ))}
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-[#1C1917]">
              Etiquetas (para filtrar rápido)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addTag();
                  }
                }}
                placeholder="Ej. clásico, primera edición, rock"
                className="w-full rounded-xl border border-[#E7E2DA] px-3.5 py-2 text-sm focus:border-[#C85A32] focus:outline-none"
              />
              <button
                type="button"
                onClick={addTag}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3 py-2 text-sm font-medium text-[#1C1917] hover:bg-[#EFEAE2]"
              >
                <Plus className="h-4 w-4" />
                Agregar
              </button>
            </div>
            {tags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {tags.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 rounded-full bg-[#EFEAE2] px-2.5 py-1 text-xs font-medium text-[#1C1917]"
                  >
                    #{t}
                    <button
                      type="button"
                      onClick={() =>
                        setTags((prev) => prev.filter((itemTag) => itemTag !== t))
                      }
                      className="text-[#57534E] hover:text-red-700"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <ImagePicker
            label="Foto del producto"
            value={imageUrl}
            imageSource={imageSource}
            title={title}
            brand={brand}
            model={modelOrEdition}
            creator={creator}
            category={category}
            onChange={(url, src) => {
              setImageUrl(url);
              setImageSource(src);
            }}
          />

          <div>
            <label className="mb-1 block text-sm font-medium text-[#1C1917]">
              Notas (visibles para quien consulte tu colección)
            </label>
            <textarea
              rows={2}
              maxLength={2000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Ya tengo la edición 2022, busco únicamente la versión en español..."
              className="w-full rounded-xl border border-[#E7E2DA] px-3.5 py-2 text-sm focus:border-[#C85A32] focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E7E2DA] px-4 py-2 text-sm font-medium text-[#57534E] hover:bg-[#FAF8F5]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#C85A32] px-5 py-2 text-sm font-semibold text-white hover:bg-[#AE4924] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEditing ? "Guardar cambios" : "Agregar ítem"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
