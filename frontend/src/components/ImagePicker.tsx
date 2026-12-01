"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Link as LinkIcon,
  Loader2,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import type {
  CollectionCategory,
  ImageSearchResponse,
  ImageSearchResult,
  ImageSourceType,
  ImportImageResponse,
  UploadResponse,
} from "@/lib/types";
import { SafeImage } from "@/components/SafeImage";

interface ImagePickerProps {
  value: string;
  imageSource: ImageSourceType;
  onChange: (url: string, source: ImageSourceType) => void;
  title?: string;
  brand?: string;
  model?: string;
  creator?: string;
  category?: CollectionCategory;
  label?: string;
}

type TabMode = "upload" | "search" | "url";

export function ImagePicker({
  value,
  imageSource,
  onChange,
  title = "",
  brand = "",
  model = "",
  creator = "",
  category = "other",
  label = "Imagen del producto",
}: ImagePickerProps) {
  const [tab, setTab] = useState<TabMode>(imageSource === "url" ? "url" : "upload");
  const [uploading, setUploading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [importingUrl, setImportingUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<ImageSearchResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [manualQuery, setManualQuery] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState(value);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const suggestedQuery = useMemo(() => {
    const parts = [title, creator, brand, model]
      .map((s) => s.trim())
      .filter(Boolean);
    return Array.from(new Set(parts)).join(" ");
  }, [title, creator, brand, model]);

  const effectiveSearchQuery = manualQuery ?? suggestedQuery;

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (file.size > 5 * 1024 * 1024) {
      setError("La imagen supera el máximo permitido de 5 MB.");
      return;
    }
    const formData = new FormData();
    formData.append("file", file);

    setUploading(true);
    try {
      const res = await apiRequest<UploadResponse>("/api/v1/media/upload", {
        method: "POST",
        body: formData,
      });
      onChange(res.url, "upload");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo subir la imagen.");
    } finally {
      setUploading(false);
    }
  };

  const runImageSearch = async (overrideQuery?: string) => {
    const queryToUse = (overrideQuery ?? effectiveSearchQuery).trim();
    if (!queryToUse && !brand.trim() && !model.trim() && !creator.trim()) {
      setError("Ingresa un nombre, marca, modelo o artista para buscar imágenes.");
      return;
    }
    setError(null);
    setSearching(true);
    setHasSearched(true);

    try {
      const params = new URLSearchParams();
      if (queryToUse) params.set("q", queryToUse);
      if (category) params.set("category", category);
      if (!overrideQuery) {
        if (brand.trim()) params.set("brand", brand.trim());
        if (model.trim()) params.set("model", model.trim());
        if (creator.trim()) params.set("creator", creator.trim());
      }
      params.set("limit", "12");

      const res = await apiRequest<ImageSearchResponse>(
        `/api/v1/media/search-images?${params.toString()}`
      );
      setResults(res.results);
      if (res.query_used && manualQuery === null) {
        setManualQuery(res.query_used);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al buscar imágenes."
      );
    } finally {
      setSearching(false);
    }
  };

  const handleSelectSearchResult = async (result: ImageSearchResult) => {
    setError(null);
    setImportingUrl(result.url);
    try {
      const res = await apiRequest<ImportImageResponse>("/api/v1/media/import-url", {
        method: "POST",
        body: JSON.stringify({ url: result.url }),
      });
      onChange(res.url, "search");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo seleccionar esta imagen."
      );
    } finally {
      setImportingUrl(null);
    }
  };

  const openSearchTabAndRun = () => {
    const nextQ = effectiveSearchQuery.trim();
    setTab("search");
    if (nextQ) {
      void runImageSearch(nextQ);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-[#1C1917]">{label}</span>
        {value && (
          <button
            type="button"
            onClick={() => onChange("", "none")}
            className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:underline"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Quitar imagen
          </button>
        )}
      </div>

      {value && (
        <div className="flex items-center gap-3 rounded-lg border border-[#E7E2DA] bg-white p-2.5">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-[#E7E2DA]">
            <SafeImage src={value} alt={title || "Vista previa"} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              Imagen seleccionada
            </p>
            <p className="truncate text-xs text-[#57534E]">{value}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#EFEAE2] p-1">
        <button
          type="button"
          onClick={() => setTab("upload")}
          className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold transition ${
            tab === "upload"
              ? "bg-white text-[#1C1917] shadow-sm"
              : "text-[#57534E] hover:text-[#1C1917]"
          }`}
        >
          <Upload className="h-3.5 w-3.5" />
          Subir foto
        </button>
        <button
          type="button"
          onClick={() => setTab("search")}
          className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold transition ${
            tab === "search"
              ? "bg-white text-[#C85A32] shadow-sm"
              : "text-[#57534E] hover:text-[#1C1917]"
          }`}
        >
          <Search className="h-3.5 w-3.5" />
          Buscar imagen
        </button>
        <button
          type="button"
          onClick={() => setTab("url")}
          className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold transition ${
            tab === "url"
              ? "bg-white text-[#1C1917] shadow-sm"
              : "text-[#57534E] hover:text-[#1C1917]"
          }`}
        >
          <LinkIcon className="h-3.5 w-3.5" />
          Pegar URL
        </button>
      </div>

      {tab === "upload" && (
        <div className="space-y-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={(e) => void handleFileChange(e.target.files?.[0])}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[#D6CFC5] bg-white px-4 py-5 text-center transition hover:border-[#C85A32]"
          >
            {uploading ? (
              <>
                <Loader2 className="h-6 w-6 animate-spin text-[#C85A32]" />
                <span className="text-xs font-medium text-[#57534E]">
                  Subiendo foto...
                </span>
              </>
            ) : (
              <>
                <Upload className="h-6 w-6 text-[#C85A32]" />
                <span className="text-sm font-semibold text-[#1C1917]">
                  Elegir foto propia del producto
                </span>
                <span className="text-xs text-[#78716C]">
                  JPG, PNG, WEBP o GIF (máx. 5 MB)
                </span>
              </>
            )}
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2">
            <span className="text-xs text-amber-950">
              ¿No tienes una foto propia? Búscala automáticamente por nombre, marca y modelo.
            </span>
            <button
              type="button"
              onClick={openSearchTabAndRun}
              className="inline-flex items-center gap-1 rounded-lg bg-[#C85A32] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#AE4924]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Buscar imagen ahora
            </button>
          </div>
        </div>
      )}

      {tab === "search" && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <input
              type="text"
              value={effectiveSearchQuery}
              onChange={(e) => setManualQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void runImageSearch(effectiveSearchQuery);
                }
              }}
              placeholder="Ej. Charly García Clics Modernos, LEGO Star Wars 75192..."
              className="w-full rounded-lg border border-[#E7E2DA] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#C85A32] focus:outline-none"
            />
            <button
              type="button"
              disabled={searching}
              onClick={() => void runImageSearch(effectiveSearchQuery)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#C85A32] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#AE4924] disabled:opacity-60"
            >
              {searching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              Buscar
            </button>
          </div>

          {suggestedQuery && suggestedQuery !== effectiveSearchQuery && (
            <button
              type="button"
              onClick={() => {
                setManualQuery(suggestedQuery);
                void runImageSearch(suggestedQuery);
              }}
              className="text-xs font-medium text-[#C85A32] hover:underline"
            >
              Usar datos cargados: &ldquo;{suggestedQuery}&rdquo;
            </button>
          )}

          {searching && (
            <div className="flex items-center justify-center py-6 text-xs text-[#57534E]">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#C85A32]" />
              Buscando imágenes en catálogos...
            </div>
          )}

          {!searching && hasSearched && results.length === 0 && (
            <p className="rounded-lg bg-white p-4 text-center text-xs text-[#57534E]">
              No encontramos imágenes con esa búsqueda. Prueba acortar el texto o usar términos en inglés/español.
            </p>
          )}

          {!searching && results.length > 0 && (
            <div className="grid max-h-64 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
              {results.map((res) => {
                const isSelected = value === res.url;
                const isImporting = importingUrl === res.url;
                return (
                  <button
                    key={res.url}
                    type="button"
                    disabled={Boolean(importingUrl)}
                    onClick={() => void handleSelectSearchResult(res)}
                    className={`group relative flex flex-col overflow-hidden rounded-lg border bg-white text-left transition ${
                      isSelected
                        ? "border-[#C85A32] ring-2 ring-[#C85A32]/30"
                        : "border-[#E7E2DA] hover:border-[#C85A32]"
                    }`}
                  >
                    <div className="relative aspect-square w-full overflow-hidden bg-[#F3EFE8]">
                      <SafeImage src={res.thumbnail_url || res.url} alt={res.title} />
                      {isImporting && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/45">
                          <Loader2 className="h-5 w-5 animate-spin text-white" />
                        </div>
                      )}
                    </div>
                    <div className="p-1.5">
                      <p className="line-clamp-1 text-[10px] font-semibold text-[#1C1917]">
                        {res.title}
                      </p>
                      <p className="text-[9px] text-[#78716C]">{res.source}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === "url" && (
        <div className="flex gap-2">
          <input
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://ejemplo.com/portada.jpg"
            className="w-full rounded-lg border border-[#E7E2DA] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#C85A32] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              const cleaned = urlInput.trim();
              if (!cleaned.startsWith("http://") && !cleaned.startsWith("https://")) {
                setError("La URL debe comenzar con http:// o https://");
                return;
              }
              setError(null);
              onChange(cleaned, "url");
            }}
            className="shrink-0 rounded-lg bg-[#1C1917] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#34302D]"
          >
            Usar URL
          </button>
        </div>
      )}

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
