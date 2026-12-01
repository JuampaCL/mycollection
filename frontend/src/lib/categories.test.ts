import { describe, expect, it } from "vitest";
import {
  CATEGORIES,
  CATEGORY_MAP,
  CONDITION_OPTIONS,
  formatConditionLabel,
  getCategoryMeta,
} from "@/lib/categories";

describe("categories helpers", () => {
  it("contains all 10 expected collection categories in CATEGORY_MAP", () => {
    expect(CATEGORIES).toHaveLength(10);
    for (const category of CATEGORIES) {
      expect(CATEGORY_MAP[category.value]).toEqual(category);
      expect(category.extraFields.length).toBeGreaterThan(0);
    }
  });

  it("returns category metadata and respects custom labels only for 'other'", () => {
    const vinyl = getCategoryMeta("vinyl", "Ignorado");
    expect(vinyl.value).toBe("vinyl");
    expect(vinyl.displayLabel).toBe("Vinilos");

    const otherCustom = getCategoryMeta("other", "  Tazas vintage  ");
    expect(otherCustom.value).toBe("other");
    expect(otherCustom.displayLabel).toBe("Tazas vintage");

    const otherBlank = getCategoryMeta("other", "   ");
    expect(otherBlank.displayLabel).toBe("Otros coleccionables");

    const unknown = getCategoryMeta("non_existent_category");
    expect(unknown.value).toBe("other");
    expect(unknown.displayLabel).toBe("Otros coleccionables");
  });

  it("formats condition labels and falls back gracefully", () => {
    expect(CONDITION_OPTIONS.length).toBeGreaterThan(3);
    expect(formatConditionLabel("sealed")).toBe("Nuevo / Sellado");
    expect(formatConditionLabel("near_mint")).toBe("Casi nuevo (Near Mint)");
    expect(formatConditionLabel("custom_state")).toBe("custom_state");
    expect(formatConditionLabel(null)).toBeNull();
    expect(formatConditionLabel("")).toBeNull();
    expect(formatConditionLabel(undefined)).toBeNull();
  });
});
