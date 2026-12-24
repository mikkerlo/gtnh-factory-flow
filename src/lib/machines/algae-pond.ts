import { getMachineSlots, withMachineSlots, type MachineSlot } from "@/lib/model/machine-slots";
import { GT_VOLTAGE_TIERS, getVoltageTierIndex, resolveVoltageTier } from "@/lib/model/tiers";
import type { FactoryNode, Recipe, RecipeOutput } from "@/lib/model/types";

/*
 * The Algae Pond (GT5U 5.09.54.205, MTEAlgaePond + RecipeLoaderAlgaePond).
 * The energy hatch's voltage tier picks the recipe: no overclocks, no
 * parallels, V[tier] * 9 / 10 EU/t. Heavy Compost, 1 at ULV and LV then
 * 2^(tier - 1) up to 64 a run, runs the next tier's recipe at the same power.
 *
 * The dataset has one recipe per tier, each listing an output once per stack.
 * Here a recipe lists each biomass once, at its average a run, and the card
 * rebuilds it for the tier it is set to.
 */

export const ALGAE_POND_MACHINE_TYPE = "Algae Pond";
export const ALGAE_COMPOST_CONTROL_ID = "algaeCompost";
export const ALGAE_COMPOST_ON = "heavy-compost";

const BIOMASS: MachineSlot[] = [
  ["", "Algae Biomass", "#a9b609"],
  ["@1", "Green Algae Biomass", "#67c82f"],
  ["@2", "Brown Algae Biomass", "#d87c0a"],
  ["@3", "Golden-Brown Algae Biomass", "#ffa318"],
  ["@4", "Red Algae Biomass", "#c63936"],
].map(([meta, displayName, dominantColor]) => ({
  kind: "item",
  id: `miscutils:item.basicagrichemitem${meta}`,
  amount: 1,
  displayName,
  dominantColor,
  modId: "miscutils",
}));

const COMPOST: MachineSlot = {
  kind: "item",
  id: "miscutils:item.basicagrichemitem@8",
  amount: 1,
  displayName: "Heavy Compost",
  modId: "miscutils",
};

/** Per recipe tier: ticks a run, then the average of each BIOMASS entry. */
const TIERS: ReadonlyArray<readonly [number, readonly number[]]> = [
  [2000, [6, 1.8, 0, 0, 0]],
  [1800, [10, 7.4, 0, 0, 0]],
  [1600, [10, 19.6, 0, 0, 0]],
  [1400, [10, 23.6, 4.6, 0, 0]],
  [1200, [10, 23.6, 9.6, 3.6, 0]],
  [1000, [10, 23.6, 13.6, 5.6, 3.6]],
  [512, [10, 27.6, 16.6, 11.6, 13.8]],
  [256, [10, 35.6, 22.6, 15.6, 15.8]],
  [128, [10, 47.6, 31.6, 21.6, 18.8]],
  [64, [10, 63.6, 43.6, 29.6, 22.8]],
  [32, [10, 83.6, 58.6, 39.6, 27.8]],
  [16, [10, 107.6, 76.6, 51.6, 33.8]],
  [8, [10, 135.6, 97.6, 65.6, 40.8]],
  [4, [10, 167.6, 121.6, 81.6, 48.8]],
  [2, [10, 203.6, 148.6, 99.6, 57.8]],
  [1, [10, 243.6, 178.6, 119.6, 67.8]],
];

export function isAlgaePondRecipe(recipe: Pick<Recipe, "machineType">): boolean {
  return recipe.machineType === ALGAE_POND_MACHINE_TYPE;
}

export function algaeCompostPerRun(hatchTier: number): number {
  return hatchTier > 1 ? Math.min(64, 2 ** (hatchTier - 1)) : 1;
}

export function algaePondEuPerTick(hatchTier: number): number {
  return Math.floor((GT_VOLTAGE_TIERS[hatchTier].maxEuT * 9) / 10);
}

export function getAlgaePondStats(node: Partial<Pick<FactoryNode, "overclockTier" | "hatchVoltageTier" | "machineConfigTiers">>) {
  const tier = resolveVoltageTier(node.hatchVoltageTier ?? node.overclockTier, "ULV");
  const hatchTier = getVoltageTierIndex(tier);
  const compost = node.machineConfigTiers?.[ALGAE_COMPOST_CONTROL_ID] === ALGAE_COMPOST_ON;
  const recipeTier = Math.min(TIERS.length - 1, hatchTier + (compost ? 1 : 0));
  const [durationTicks, amounts] = TIERS[recipeTier];
  return {
    tier,
    durationTicks,
    eut: algaePondEuPerTick(hatchTier),
    amounts,
    compostPerRun: compost ? algaeCompostPerRun(hatchTier) : 0,
  };
}

/** The biomass slots, drawn as the recipe already draws them where it can. */
function biomassOutputs(recipe: Recipe, amounts: readonly number[]): RecipeOutput[] {
  const known = [...getMachineSlots(recipe), ...recipe.outputs];
  return BIOMASS.flatMap((slot, index) => {
    if (!amounts[index]) return [];
    const drawn = known.find((entry) => entry.id === slot.id);
    return [{ ...slot, ...drawn, amount: amounts[index], chance: undefined }];
  });
}

/** A dataset recipe as the recipe book shows it: its own tier, its power, one row a biomass. */
export function enrichAlgaePondRecipe(recipe: Recipe): Recipe {
  const recipeTier = recipe.specialValue;
  if (recipeTier === undefined || !TIERS[recipeTier] || getMachineSlots(recipe).length > 0) {
    return recipe;
  }
  // Only compost reaches the last recipe: no hatch tier sits at its index.
  const hatchTier = Math.min(recipeTier, GT_VOLTAGE_TIERS.length - 1);
  const slots = [...BIOMASS, COMPOST].map((slot) => ({
    ...slot,
    ...recipe.outputs.find((output) => output.id === slot.id),
    amount: 1,
    chance: undefined,
  }));
  return withMachineSlots(
    {
      ...recipe,
      name: ALGAE_POND_MACHINE_TYPE,
      minimumTier: GT_VOLTAGE_TIERS[hatchTier].tier,
      eut: algaePondEuPerTick(hatchTier),
      durationTicks: TIERS[recipeTier][0],
      runtimeCalculation: undefined,
      outputs: biomassOutputs(recipe, TIERS[recipeTier][1]),
    },
    slots,
  );
}

/**
 * The recipe this card runs. Its tier floor and EU/t are ULV's so every hatch
 * tier stays on offer; the card's own draw comes from getAlgaePondStats.
 */
export function applyAlgaePondSettings(
  recipe: Recipe,
  node: Partial<Pick<FactoryNode, "overclockTier" | "hatchVoltageTier" | "machineConfigTiers">>,
): Recipe {
  const stats = getAlgaePondStats(node);
  const compost = getMachineSlots(recipe).find((slot) => slot.id === COMPOST.id) ?? COMPOST;
  return {
    ...recipe,
    minimumTier: "ULV",
    eut: algaePondEuPerTick(0),
    durationTicks: stats.durationTicks,
    runtimeCalculation: undefined,
    inputs: stats.compostPerRun ? [{ ...compost, amount: stats.compostPerRun }] : [],
    outputs: biomassOutputs(recipe, stats.amounts),
  };
}
