import { describe, expect, it } from "vitest";
import { enrichPassiveProductionRecipe } from "@/lib/model/passive-production";
import { applyRecipeInputOverrides } from "@/lib/model/recipe-input-overrides";
import { getRecipeMinimumVoltageTier } from "@/lib/model/tiers";
import type { FactoryNode, Recipe } from "@/lib/model/types";
import { getOverclockedRecipeStats } from "@/lib/solver/overclock";
import { averageReading, fieldLife, getDrillStats } from "./drilling-rig";

const oil: Recipe = {
  id: "underground-oil",
  name: "Underground Fluid: Oil",
  kind: "underground_fluid",
  machineType: "Underground Fluid",
  minimumTier: "NONE",
  durationTicks: 1,
  eut: 0,
  inputs: [],
  outputs: [{ kind: "fluid", id: "oil", amount: 1 }],
  metadata: { deposits: [{ dimension: "Overworld", abbr: "Ow", minAmount: 0, maxAmount: 625 }] },
};

const run = (overclockTier: string, machineConfigTiers?: Record<string, string>) => {
  const card = { overclockTier, machineConfigTiers } as FactoryNode;
  const recipe = applyRecipeInputOverrides(enrichPassiveProductionRecipe(oil), card);
  return { recipe, stats: getOverclockedRecipeStats(recipe, card), litres: recipe.outputs[0].amount };
};

describe("Fluid Drilling Rig", () => {
  it("shows a Rig I on an average chunk in the recipe book", () => {
    expect(averageReading({ minAmount: 0, maxAmount: 625 })).toBe(104);
    expect(enrichPassiveProductionRecipe(oil)).toMatchObject({ minimumTier: "MV", eut: 112, durationTicks: 8 });
  });

  it("pumps the reading times its speed from each chunk", () => {
    const one = run("MV", { depositReading: "100" });
    expect(one.litres).toBe(50);
    expect(one.stats).toMatchObject({ eut: 112, durationTicks: 8, overclockSteps: 0 });
    // Rig II: 4 chunks, one tier over its HV minimum, speed 0.75.
    const two = run("EV", { drillingRig: "drilling-rig-ii", depositReading: "100" });
    expect(two.litres).toBe(300);
    expect(two.stats).toMatchObject({ tier: "EV", eut: 1792, durationTicks: 4 });
  });

  it("floors the tier at the rig's minimum", () => {
    const four = run("LV", { drillingRig: "drilling-rig-iv" });
    expect(four.stats.tier).toBe("IV");
    expect(getRecipeMinimumVoltageTier(four.recipe)).toBe("IV");
  });

  it("gives the Infinite rig its five extra speed tiers and parallels", () => {
    const infinite = run("UEV", { drillingRig: "infinite-rig", depositReading: "100" });
    // 64 chunks x 100 L x 2.0 speed x 3 parallels.
    expect(infinite.litres).toBe(38400);
    expect(infinite.stats.durationTicks).toBe(1);
  });

  it("drains a chunk in a straight line, and any speed gets the same litres out", () => {
    // A 100 L chunk, decrease 5 at speed 1: 99,000 operations from 500,000 down to under 5,000.
    expect(fieldLife(100, 1, 5, 8)).toEqual({ ticks: 99000 * 8, litresPerChunk: 4999500 });
    const fast = fieldLife(100, 2, 5, 8)!;
    expect(fast.ticks).toBe(49750 * 8);
    expect(fast.litresPerChunk / 4999500).toBeCloseTo(1, 1);
    expect(fieldLife(1, 0.5, 5, 8)).toBeUndefined();
    expect(fieldLife(100, 1, undefined, 8)).toBeUndefined();
  });

  it("runs a card at the fresh rate or at half of it over the field's life", () => {
    const fresh = run("MV", { depositReading: "100" });
    const life = run("MV", { depositReading: "100", drillRate: "life-average" });
    expect(life.litres).toBe(fresh.litres / 2);
    const infinite = run("UHV", { drillingRig: "infinite-rig", drillRate: "life-average" });
    const card = { overclockTier: "UHV", machineConfigTiers: { drillingRig: "infinite-rig" } } as unknown as FactoryNode;
    expect(getDrillStats(oil, card)).toMatchObject({ drains: false, averaged: false, lifeTicks: undefined });
    expect(infinite.litres).toBe(getDrillStats(oil, card).litres);
  });

  it("follows the energy hatch the card's tier chip sets", () => {
    const card = { overclockTier: "MV", hatchVoltageTier: "HV" } as unknown as FactoryNode;
    expect(getDrillStats(oil, card)).toMatchObject({ tier: "HV", speed: 0.75, eut: 448, durationTicks: 4 });
  });
});
