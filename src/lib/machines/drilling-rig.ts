import { getMachineSlots, withMachineSlots, type MachineSlot } from "@/lib/model/machine-slots";
import type { FactoryNode, MachineConfigControl, Recipe } from "@/lib/model/types";
import { GT_VOLTAGE_TIERS, getVoltageTierIndex, resolveVoltageTier } from "@/lib/model/tiers";

/*
 * Underground fluid comes up a Fluid Drilling Rig (GT5U 5.09.54.205, MTEOilDrillBase,
 * MTEOilDrillInfinite, UndergroundOil):
 *   chunks      r x r, r = 1, 2, 4, 8, 8 (the default work area, the largest)
 *   speed       0.5 + 0.25 per hatch tier over the rig's minimum
 *   L a cycle   chunks x floor(reading x speed); a reading is what a prospector shows
 *   cycle       (64 r^2 >> (min - 1)) / 2^tier ticks, at least 1
 *   EU/t        7 x 4^tier
 * The Infinite rig counts five more tiers of speed, runs 2 parallels a tier over UHV
 * (plus one) and never drains. The others drain their chunks, so their rate is the
 * rate at this reading. Batch mode, maintenance and the pipe descent are left out.
 */

export const UNDERGROUND_FLUID_MACHINE_TYPE = "Underground Fluid";
export const DRILL_CONTROL_ID = "drillingRig";
export const DIMENSION_CONTROL_ID = "drillDimension";
export const READING_CONTROL_ID = "depositReading";
const AVERAGE = "average";

const DRILLS = [
  { label: "Drilling Rig I", block: 1157, range: 1, minTier: 2 },
  { label: "Drilling Rig II", block: 141, range: 2, minTier: 3 },
  { label: "Drilling Rig III", block: 142, range: 4, minTier: 4 },
  { label: "Drilling Rig IV", block: 149, range: 8, minTier: 5 },
  { label: "Infinite Rig", block: 148, range: 8, minTier: 9, infinite: true },
];

const READINGS = [10, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500, 625, 800, 1000, 1250, 1600, 2000,
  2500, 3500, 5000, 7500, 10000, 12500];

const drillSlot = (drill: (typeof DRILLS)[number]): MachineSlot => ({
  kind: "item",
  id: `gregtech:gt.blockmachines@${drill.block}`,
  amount: 1,
  displayName: drill.label,
});

const selectedDrill = (settings: Record<string, string> | undefined) =>
  DRILLS.find((entry) => slug(entry.label) === settings?.[DRILL_CONTROL_ID]) ?? DRILLS[0];

/** The rig a card names and pictures: its controller block, under the planner's own name. */
export function getDrillPicture(recipe: Pick<Recipe, "metadata">, node: Partial<Pick<FactoryNode, "machineConfigTiers">>) {
  const rig = drillSlot(selectedDrill(node.machineConfigTiers));
  const drawn = getMachineSlots(recipe).find((slot) => slot.id === rig.id);
  return { ...drawn, ...rig };
}

export interface Deposit {
  dimension: string;
  abbr: string;
  minAmount: number;
  maxAmount: number;
}

export function isUndergroundFluidRecipe(recipe: Pick<Recipe, "machineType">): boolean {
  return recipe.machineType === UNDERGROUND_FLUID_MACHINE_TYPE;
}

export function getDeposits(recipe: Pick<Partial<Recipe>, "metadata">): Deposit[] {
  const deposits = recipe.metadata?.deposits;
  return Array.isArray(deposits) ? (deposits as Deposit[]) : [];
}

/**
 * The mean reading of a fresh chunk. GT draws the fifth root of the amount evenly up to
 * that of the maximum, raised to the minimum's (GTUOFluid#getRandomAmount).
 */
export function averageReading(deposit: Pick<Deposit, "minAmount" | "maxAmount">): number {
  if (!deposit.maxAmount) return 0;
  const floorShare = (deposit.minAmount / deposit.maxAmount) ** 1.2;
  return Math.round((deposit.maxAmount * (1 + 5 * floorShare)) / 6);
}

const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-");

function control(
  id: string,
  label: string,
  options: Array<{ key: string; label: string; icon?: string }>,
): MachineConfigControl {
  const tiers = options.map((option) => ({
    key: option.key,
    label: option.label,
    resource: {
      kind: "item" as const,
      id: option.icon ?? `factoryflow:machine_config/${slug(id)}_${slug(option.key)}`,
      amount: 1,
      displayName: option.label,
      tooltip: [label],
      consumed: false,
    },
  }));
  return { id, label, minimumKey: tiers[0].key, defaultKey: tiers[0].key, tiers };
}

export function getDrillControls(recipe: Partial<Recipe>): MachineConfigControl[] {
  const deposits = getDeposits(recipe);
  if (deposits.length === 0) return [];
  // A chunk rolls up to a quarter over its dimension's maximum.
  const highest = Math.max(...deposits.map((deposit) => deposit.maxAmount)) * 1.25;
  return [
    control(
      DRILL_CONTROL_ID,
      "Drill",
      DRILLS.map((drill) => ({
        key: slug(drill.label),
        label: drill.label,
        icon: `gregtech:gt.blockmachines@${drill.block}`,
      })),
    ),
    control(
      DIMENSION_CONTROL_ID,
      "Dimension",
      deposits.map((deposit) => ({ key: slug(deposit.abbr), label: deposit.dimension })),
    ),
    control(READING_CONTROL_ID, "Deposit", [
      { key: AVERAGE, label: "Average" },
      ...READINGS.filter((reading) => reading <= highest).map((reading) => ({
        key: String(reading),
        label: `${reading} L`,
      })),
    ]),
  ];
}

export function getDrillStats(
  recipe: Pick<Recipe, "metadata">,
  node: Partial<Pick<FactoryNode, "overclockTier" | "machineConfigTiers">>,
) {
  const settings = node.machineConfigTiers ?? {};
  const drill = selectedDrill(settings);
  const deposits = getDeposits(recipe);
  const deposit = deposits.find((entry) => slug(entry.abbr) === settings[DIMENSION_CONTROL_ID]) ?? deposits[0];
  const picked = Number(settings[READING_CONTROL_ID]);
  const reading = picked > 0 ? picked : deposit ? averageReading(deposit) : 0;

  const requested = getVoltageTierIndex(resolveVoltageTier(node.overclockTier, GT_VOLTAGE_TIERS[drill.minTier].tier));
  const tier = Math.max(drill.minTier, requested);
  const over = tier - drill.minTier;
  const speed = 0.5 + (over + (drill.infinite ? 5 : 0)) * 0.25;
  const chunks = drill.range * drill.range;
  const parallels = drill.infinite ? over * 2 + 1 : 1;
  return {
    tier: GT_VOLTAGE_TIERS[tier].tier,
    minimumTier: GT_VOLTAGE_TIERS[drill.minTier].tier,
    minimumEuPerTick: 7 * 4 ** drill.minTier,
    eut: 7 * 4 ** tier,
    durationTicks: Math.max(1, Math.floor(((64 * chunks) >> (drill.minTier - 1)) / 2 ** tier)),
    reading,
    speed,
    chunks,
    parallels,
    litres: chunks * Math.floor(reading * speed) * parallels,
  };
}

/** The recipe this card runs: the rig's litres a cycle, floored at the rig's own tier. */
export function applyDrillSettings(
  recipe: Recipe,
  node: Partial<Pick<FactoryNode, "overclockTier" | "machineConfigTiers">>,
): Recipe {
  if (getDeposits(recipe).length === 0) return recipe;
  const stats = getDrillStats(recipe, node);
  return {
    ...recipe,
    minimumTier: stats.minimumTier,
    eut: stats.minimumEuPerTick,
    durationTicks: stats.durationTicks,
    runtimeCalculation: undefined,
    outputs: recipe.outputs.map((output) => ({ ...output, amount: stats.litres })),
  };
}

/** The recipe book's card: a Drilling Rig I on an average chunk. */
export function enrichUndergroundFluidRecipe(recipe: Recipe): Recipe {
  if (getMachineSlots(recipe).length > 0) return recipe;
  return withMachineSlots(applyDrillSettings(recipe, {}), DRILLS.map(drillSlot));
}
