"use client";

import React from "react";
import { CheckCircle2, Edit3, Gift, Trash2, X } from "lucide-react";
import { formatConditionLabel, getCategoryMeta } from "@/lib/categories";
import type { CollectionCategory, Item } from "@/lib/types";
import { SafeImage } from "@/components/SafeImage";

interface ItemDetailModalProps {
  item: Item;
  category: CollectionCategory;
  isOwner: boolean;
  onClose: () => void;
  onEdit: (item: Item) => void;
  onDelete: (item: Item) => void;
  onToggleStatus: (item: Item) => void;
}

export function ItemDetailModal({
  item,
  category,
  isOwner,
  onClose,
  onEdit,
  onDelete,
  onToggleStatus,
}: ItemDetailModalProps) {
  const catMeta = getCategoryMeta(category);
  const conditionLabel = formatConditionLabel(item.condition);
  const extraEntries = Object.entries(item.extra_attributes || {});

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E7E2DA] bg-white shadow-xl">
        <div className="grid md:grid-cols-2">
          <div className="aspect-square bg-[#F3EFE8]">
            <SafeImage
              src={item.image_url}
              alt={item.title}
              fallbackText={item.title}
            />
          </div>

          <div className="flex flex-col justify-between p-6">
            <div>
              <div className="mb-3 flex items-start justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                    item.status === "owned"
                      ? "bg-emerald-100 text-emerald-900"
                      : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {item.status === "owned" ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Ya lo tiene
                    </>
                  ) : (
                    <>
                      <Gift className="h-3.5 w-3.5" />
                      Lo quiere (Wishlist)
                    </>
                  )}
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg p-1 text-[#57534E] hover:bg-[#FAF8F5]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <h3 className="font-display text-xl font-bold text-[#1C1917]">
                {item.title}
              </h3>

              {item.creator && (
                <p className="mt-1 text-sm font-medium text-[#57534E]">
                  {catMeta.creatorLabel}:{" "}
                  <span className="text-[#1C1917]">{item.creator}</span>
                </p>
              )}

              <dl className="mt-4 space-y-1.5 border-t border-[#EFEAE2] pt-3 text-xs">
                {item.brand && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C]">{catMeta.brandLabel}</dt>
                    <dd className="font-medium text-[#1C1917]">{item.brand}</dd>
                  </div>
                )}
                {item.model_or_edition && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C]">{catMeta.modelLabel}</dt>
                    <dd className="font-medium text-[#1C1917]">
                      {item.model_or_edition}
                    </dd>
                  </div>
                )}
                {item.release_year && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C]">Año</dt>
                    <dd className="font-medium text-[#1C1917]">
                      {item.release_year}
                    </dd>
                  </div>
                )}
                {conditionLabel && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#78716C]">Estado físico</dt>
                    <dd className="font-medium text-[#1C1917]">
                      {conditionLabel}
                    </dd>
                  </div>
                )}
                {extraEntries.map(([key, val]) => (
                  <div key={key} className="flex justify-between gap-2">
                    <dt className="text-[#78716C]">{key}</dt>
                    <dd className="font-medium text-[#1C1917]">{val}</dd>
                  </div>
                ))}
              </dl>

              {item.tags.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {item.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-[#FAF8F5] px-2.5 py-0.5 text-[11px] font-medium text-[#57534E] border border-[#E7E2DA]"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              {item.notes && (
                <div className="mt-3 rounded-xl bg-[#FAF8F5] p-3 text-xs text-[#57534E]">
                  {item.notes}
                </div>
              )}
            </div>

            {isOwner && (
              <div className="mt-5 flex flex-wrap gap-2 border-t border-[#EFEAE2] pt-4">
                <button
                  type="button"
                  onClick={() => onToggleStatus(item)}
                  className="flex-1 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#EFEAE2]"
                >
                  {item.status === "wishlist"
                    ? "Marcar como Lo tengo"
                    : "Mover a Wishlist"}
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(item)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E7E2DA] px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#FAF8F5]"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(item)}
                  className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
