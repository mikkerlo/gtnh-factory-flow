import { describe, expect, it } from "vitest";
import { applyRecipeInputOverrides } from "@/lib/model/recipe-input-overrides";
import { enrichPassiveProductionRecipe } from "@/lib/model/passive-production";
import { getRecipeMinimumVoltageTier } from "@/lib/model/tiers";
import type { FactoryNode, Recipe } from "@/lib/model/types";
import { getOverclockedRecipeStats } from "@/lib/solver/overclock";
import { algaeCompostPerRun } from "./algae-pond";

const GREEN = "miscutils:item.basicagrichemitem@1";
const RED = "miscutils:item.basicagrichemitem@4";
const COMPOST = "miscutils:item.basicagrichemitem@8";

/** The dataset's tier 2 recipe. */
const tierTwo: Recipe = {
  id: "algae-2",
  name: "Algae Pond: Algae Biomass",
  machineType: "Algae Pond",
  minimumTier: "ULV",
  durationTicks: 1600,
  eut: 0,
  specialValue: 2,
  inputs: [],
  outputs: [
    { kind: "item", id: "miscutils:item.basicagrichemitem", amount: 10 },
    { kind: "item", id: GREEN, amount: 7, iconPath: "/green.png" },
    { kind: "item", id: GREEN, amount: 14, chance: 0.9 },
  ],
};

const node = (overclockTier: string, compost = false) =>
  ({
    id: "pond",
    recipeId: tierTwo.id,
    machineCount: 1,
    parallel: 1,
    overclockTier,
    machineConfigTiers: compost ? { algaeCompost: "heavy-compost" } : undefined,
    enabled: true,
    position: { x: 0, y: 0 },
  }) as FactoryNode;

const run = (card: FactoryNode) => {
  const recipe = applyRecipeInputOverrides(enrichPassiveProductionRecipe(tierTwo), card);
  return { recipe, stats: getOverclockedRecipeStats(recipe, card) };
};
const amount = (slots: Recipe["outputs"], id: string) => slots.find((slot) => slot.id === id)?.amount;

describe("Algae Pond", () => {
  it("lists each biomass once in the recipe book, at its own tier and draw", () => {
    const recipe = enrichPassiveProductionRecipe(tierTwo);
    expect(recipe.outputs).toHaveLength(2);
    expect(amount(recipe.outputs, GREEN)).toBe(19.6);
    expect(recipe).toMatchObject({ minimumTier: "MV", eut: 115 });
    expect(enrichPassiveProductionRecipe(recipe)).toEqual(recipe);
  });

  it("runs the recipe of the card's tier at 9/10 of the hatch voltage", () => {
    const { recipe, stats } = run(node("IV"));
    expect(stats).toMatchObject({ tier: "IV", eut: 7372, durationTicks: 1000, overclockSteps: 0 });
    expect(amount(recipe.outputs, RED)).toBe(3.6);
    expect(recipe.inputs).toEqual([]);
    expect(amount(recipe.outputs, GREEN)).toBe(23.6);
  });

  it("can be turned down below the tier it was added at", () => {
    const { recipe, stats } = run(node("LV"));
    expect(stats).toMatchObject({ tier: "LV", eut: 28, durationTicks: 1800 });
    expect(getRecipeMinimumVoltageTier(recipe)).toBe("ULV");
    expect(amount(recipe.outputs, GREEN)).toBe(7.4);
  });

  it("feeds compost to run the next tier at the same power", () => {
    const { recipe, stats } = run(node("IV", true));
    expect(stats).toMatchObject({ eut: 7372, durationTicks: 512 });
    expect(amount(recipe.inputs, COMPOST)).toBe(16);
    expect(amount(recipe.outputs, RED)).toBe(13.8);
    expect(recipe.outputs.find((slot) => slot.id === GREEN)?.iconPath).toBe("/green.png");
  });

  it("takes 1 compost at ULV and LV, doubling to 64", () => {
    expect([0, 1, 2, 5, 7, 14].map(algaeCompostPerRun)).toEqual([1, 1, 2, 16, 64, 64]);
  });
});
