"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { BookOpen, Loader2 } from "lucide-react";
import { searchBooks, type BookSuggestion } from "@/lib/bookLookup";

interface BookTitleAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onSelect: (book: BookSuggestion) => void;
  placeholder?: string;
  className?: string;
  /** Milisegundos de espera tras la última tecla antes de consultar. */
  debounceMs?: number;
  minChars?: number;
}

export function BookTitleAutocomplete({
  value,
  onChange,
  onSelect,
  placeholder,
  className,
  debounceMs = 350,
  minChars = 3,
}: BookTitleAutocompleteProps) {
  const listId = useId();
  const [suggestions, setSuggestions] = useState<BookSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  // Solo buscamos cuando la persona escribe, no cuando el valor llega desde
  // fuera (al editar un ítem existente o tras elegir una sugerencia).
  const [query, setQuery] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const trimmed = query?.trim() ?? "";
    // Con menos de minChars no consultamos; el panel ya se oculta solo.
    if (trimmed.length < minChars) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setFailed(false);
      try {
        const results = await searchBooks(trimmed, controller.signal);
        setSuggestions(results);
        setActiveIndex(-1);
        setOpen(true);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setSuggestions([]);
          setFailed(true);
          setOpen(true);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, debounceMs);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, debounceMs, minChars]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const choose = (book: BookSuggestion) => {
    setQuery(null);
    setSuggestions([]);
    setOpen(false);
    setActiveIndex(-1);
    onSelect(book);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      choose(suggestions[activeIndex]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const hasQuery = (query?.trim().length ?? 0) >= minChars;
  const searching = loading && hasQuery;
  const showPanel = open && hasQuery && !searching;

  return (
    <div ref={containerRef} className="relative">
      <input
        type="text"
        required
        maxLength={200}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setQuery(e.target.value);
        }}
        onKeyDown={handleKeyDown}
        onFocus={() => suggestions.length > 0 && setOpen(true)}
        placeholder={placeholder}
        className={className}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-activedescendant={
          activeIndex >= 0 ? `${listId}-opt-${activeIndex}` : undefined
        }
      />
      {searching && (
        <Loader2
          aria-label="Buscando libros"
          className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#A8A29E]"
        />
      )}

      {showPanel && (
        <div className="absolute left-0 right-0 z-20 mt-1 overflow-hidden rounded-xl border border-[#E7E2DA] bg-white shadow-lg">
          {suggestions.length > 0 ? (
            <ul id={listId} role="listbox" className="max-h-72 overflow-y-auto py-1">
              {suggestions.map((book, index) => {
                const meta = [
                  book.authors.slice(0, 2).join(", "),
                  book.publisher,
                  book.year,
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <li
                    key={`${book.key}-${index}`}
                    id={`${listId}-opt-${index}`}
                    role="option"
                    aria-selected={index === activeIndex}
                    // mousedown para elegir antes de que el input pierda el foco
                    onMouseDown={(e) => {
                      e.preventDefault();
                      choose(book);
                    }}
                    onMouseEnter={() => setActiveIndex(index)}
                    className={`flex cursor-pointer items-center gap-3 px-3 py-2 ${
                      index === activeIndex ? "bg-[#FAF8F5]" : ""
                    }`}
                  >
                    <div className="flex h-12 w-8 shrink-0 items-center justify-center overflow-hidden rounded bg-[#F3EFE8]">
                      {book.coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={book.coverUrl.replace("-L.jpg", "-S.jpg")}
                          alt=""
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <BookOpen className="h-4 w-4 text-[#A8A29E]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#1C1917]">
                        {book.title}
                      </p>
                      {meta && (
                        <p className="truncate text-xs text-[#78716C]">{meta}</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p id={listId} className="px-3 py-2.5 text-xs text-[#78716C]">
              {failed
                ? "No se pudo consultar el catálogo de libros. Puedes completar los datos a mano."
                : "Sin coincidencias en Open Library. Puedes completar los datos a mano."}
            </p>
          )}
          <p className="border-t border-[#EFEAE2] bg-[#FAF8F5] px-3 py-1.5 text-[10px] text-[#A8A29E]">
            Sugerencias de Open Library · todo queda editable
          </p>
        </div>
      )}
    </div>
  );
}
