import { describe, expect, it } from "vitest";
import { enrichPassiveProductionRecipe } from "@/lib/model/passive-production";
import type { FactoryNode, Recipe } from "@/lib/model/types";
import { settingPatch } from "../menus/settings-model";
import { specialKindOf } from "./special-model";

const oil = enrichPassiveProductionRecipe({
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
} as Recipe);

const node = {
  recipeId: oil.id,
  overclockTier: "MV",
  hatchVoltageTier: "MV",
  hatchAmps: 1,
  machineConfigTiers: { depositReading: "250" },
} as unknown as FactoryNode;

describe("drilling card", () => {
  it("is a card of its own", () => {
    expect(specialKindOf(oil, node)).toBe("drill");
  });

  it("raises the hatch to the rig picked, keeping the typed reading", () => {
    expect(settingPatch(oil, node, "drillingRig", "drilling-rig-iv")).toEqual({
      machineConfigTiers: { depositReading: "250", drillingRig: "drilling-rig-iv" },
      overclockTier: "IV",
      hatchVoltageTier: "IV",
      powerEuT: 8192,
    });
  });

  it("drops the typed reading with the dimension it was taken in", () => {
    expect(settingPatch(oil, node, "drillDimension", "mo")).toEqual({
      machineConfigTiers: { drillDimension: "mo" },
    });
  });
});
