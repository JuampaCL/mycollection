"use client";

import React, { useState } from "react";
import { Eye, EyeOff, Loader2, X } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { CATEGORIES } from "@/lib/categories";
import type { Collection, CollectionCategory, ImageSourceType } from "@/lib/types";
import { ImagePicker } from "@/components/ImagePicker";

interface CollectionModalProps {
  collection?: Collection | null;
  onClose: () => void;
  onSaved: (collection: Collection) => void;
}

export function CollectionModal({
  collection,
  onClose,
  onSaved,
}: CollectionModalProps) {
  const isEditing = Boolean(collection);
  const [name, setName] = useState(collection?.name ?? "");
  const [category, setCategory] = useState<CollectionCategory>(
    collection?.category ?? "vinyl"
  );
  const [customCategoryLabel, setCustomCategoryLabel] = useState(
    collection?.custom_category_label ?? ""
  );
  const [description, setDescription] = useState(collection?.description ?? "");
  const [isPrivate, setIsPrivate] = useState(collection?.is_private ?? false);
  const [coverImageUrl, setCoverImageUrl] = useState(
    collection?.cover_image_url ?? ""
  );
  const [coverSource, setCoverSource] = useState<ImageSourceType>(
    collection?.cover_image_url ? "url" : "none"
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Ingresa un nombre para la colección.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        category,
        custom_category_label:
          category === "other" ? customCategoryLabel.trim() || null : null,
        description: description.trim() || null,
        is_private: isPrivate,
        cover_image_url: coverImageUrl.trim() || null,
      };
      const saved = isEditing
        ? await apiRequest<Collection>(`/api/v1/collections/${collection!.id}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
          })
        : await apiRequest<Collection>("/api/v1/collections", {
            method: "POST",
            body: JSON.stringify(payload),
          });
      onSaved(saved);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo guardar la colección."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#E7E2DA] bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold text-[#1C1917]">
            {isEditing ? "Editar colección" : "Nueva colección"}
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
          <div>
            <label className="mb-1 block text-sm font-medium text-[#1C1917]">
              Nombre de la colección *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Vinilos Rock Nacional, Biblioteca Sci-Fi..."
              className="w-full rounded-xl border border-[#E7E2DA] px-3.5 py-2.5 text-sm focus:border-[#C85A32] focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-[#1C1917]">
                Categoría
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CollectionCategory)}
                className="w-full rounded-xl border border-[#E7E2DA] bg-white px-3.5 py-2.5 text-sm focus:border-[#C85A32] focus:outline-none"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            {category === "other" && (
              <div>
                <label className="mb-1 block text-sm font-medium text-[#1C1917]">
                  Tipo personalizado
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={customCategoryLabel}
                  onChange={(e) => setCustomCategoryLabel(e.target.value)}
                  placeholder="Ej. Tazas, Relojes, Monedas"
                  className="w-full rounded-xl border border-[#E7E2DA] px-3.5 py-2.5 text-sm focus:border-[#C85A32] focus:outline-none"
                />
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#1C1917]">
              Descripción (opcional)
            </label>
            <textarea
              rows={2}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Cuenta qué coleccionas aquí o preferencias de ediciones para regalos..."
              className="w-full rounded-xl border border-[#E7E2DA] px-3.5 py-2.5 text-sm focus:border-[#C85A32] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setIsPrivate(false)}
              className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                !isPrivate
                  ? "border-[#C85A32] bg-[#FFF8F5]"
                  : "border-[#E7E2DA] bg-white hover:bg-[#FAF8F5]"
              }`}
            >
              <Eye className="mt-0.5 h-4 w-4 shrink-0 text-[#C85A32]" />
              <div>
                <p className="text-xs font-semibold text-[#1C1917]">
                  Visible en la app
                </p>
                <p className="text-[11px] text-[#57534E]">
                  Otros usuarios registrados pueden verla para evitar regalos repetidos.
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setIsPrivate(true)}
              className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                isPrivate
                  ? "border-[#1C1917] bg-[#F5F3EF]"
                  : "border-[#E7E2DA] bg-white hover:bg-[#FAF8F5]"
              }`}
            >
              <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-[#1C1917]" />
              <div>
                <p className="text-xs font-semibold text-[#1C1917]">
                  Privada (solo yo)
                </p>
                <p className="text-[11px] text-[#57534E]">
                  Oculta para todos los demás usuarios y búsquedas.
                </p>
              </div>
            </button>
          </div>

          <ImagePicker
            label="Portada de la colección (opcional)"
            value={coverImageUrl}
            imageSource={coverSource}
            title={name}
            category={category}
            onChange={(url, src) => {
              setCoverImageUrl(url);
              setCoverSource(src);
            }}
          />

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
              {isEditing ? "Guardar cambios" : "Crear colección"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
