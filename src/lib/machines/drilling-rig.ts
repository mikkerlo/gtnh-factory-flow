import { getMachineSlots, withMachineSlots, type MachineSlot } from "@/lib/model/machine-slots";
import type { FactoryNode, MachineConfigControl, Recipe } from "@/lib/model/types";
import { GT_VOLTAGE_TIERS, getVoltageTierIndex, resolveVoltageTier } from "@/lib/model/tiers";

/*
 * Underground fluid comes up a Fluid Drilling Rig (GT5U 5.09.54.279, MTEOilDrillBase,
 * MTEOilDrillInfinite, UndergroundOil):
 *   chunks      r x r, r = 1, 2, 4, 8, 8 (the default work area, the largest)
 *   speed       0.5 + 0.25 per hatch tier over the rig's minimum
 *   L a cycle   chunks x floor(reading x speed); a reading is what a prospector shows
 *   cycle       (64 r^2 >> (min - 1)) / 2^tier ticks, at least 1
 *   EU/t        7 x 4^tier
 * The Infinite rig counts five more tiers of speed, runs 2 parallels a tier over UHV
 * (plus one) and never drains. The others take `decrease x speed` out of each chunk
 * a cycle (a chunk holds reading x 5000), so output falls in a straight line until
 * the chunk is dry: the life average is half the fresh rate, and a chunk gives about
 * 2500 x reading^2 / decrease litres whatever the rig. A card runs at the fresh rate
 * or the life average. Batch mode, maintenance and the pipe descent are left out.
 */

export const UNDERGROUND_FLUID_MACHINE_TYPE = "Underground Fluid";
export const DRILL_CONTROL_ID = "drillingRig";
export const DIMENSION_CONTROL_ID = "drillDimension";
/** A typed prospector reading; unset is the dimension's average. */
export const READING_SETTING_ID = "depositReading";
export const RATE_CONTROL_ID = "drillRate";
const LIFE_AVERAGE = "life-average";
/** UndergroundOil.DIVIDER: a chunk holds its reading times this. */
const DIVIDER = 5000;
/** GTUODimensionList gives every fluid in every dimension this, and the pack ships no override. */
const DEFAULT_DECREASE = 5;

const DRILLS = [
  { label: "Drilling Rig I", block: 1157, range: 1, minTier: 2 },
  { label: "Drilling Rig II", block: 141, range: 2, minTier: 3 },
  { label: "Drilling Rig III", block: 142, range: 4, minTier: 4 },
  { label: "Drilling Rig IV", block: 149, range: 8, minTier: 5 },
  { label: "Infinite Rig", block: 148, range: 8, minTier: 9, infinite: true },
];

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

/** The hatch a card needs once it takes this rig: its own, raised to the rig's minimum. */
export function hatchForDrill(drillKey: string, current: string | undefined) {
  const drill = selectedDrill({ [DRILL_CONTROL_ID]: drillKey });
  const has = current ? getVoltageTierIndex(resolveVoltageTier(current, GT_VOLTAGE_TIERS[0].tier)) : 0;
  return GT_VOLTAGE_TIERS[Math.max(drill.minTier, has)].tier;
}

export interface Deposit {
  dimension: string;
  abbr: string;
  minAmount: number;
  maxAmount: number;
  /** What one operation at speed 1 takes from a chunk, when a dataset says other than the default. */
  decreaseAmount?: number;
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
    control(RATE_CONTROL_ID, "Rate", [
      { key: "fresh", label: "Fresh field" },
      { key: LIFE_AVERAGE, label: "Life average" },
    ]),
  ];
}

export function getDrillStats(
  recipe: Pick<Recipe, "metadata">,
  node: Partial<Pick<FactoryNode, "overclockTier" | "hatchVoltageTier" | "machineConfigTiers">>,
) {
  const settings = node.machineConfigTiers ?? {};
  const drill = selectedDrill(settings);
  const deposits = getDeposits(recipe);
  const deposit = deposits.find((entry) => slug(entry.abbr) === settings[DIMENSION_CONTROL_ID]) ?? deposits[0];
  const picked = Number(settings[READING_SETTING_ID]);
  const reading = picked > 0 ? picked : deposit ? averageReading(deposit) : 0;

  const requested = getVoltageTierIndex(resolveVoltageTier(node.hatchVoltageTier ?? node.overclockTier, GT_VOLTAGE_TIERS[drill.minTier].tier));
  const tier = Math.max(drill.minTier, requested);
  const over = tier - drill.minTier;
  const speed = 0.5 + (over + (drill.infinite ? 5 : 0)) * 0.25;
  const chunks = drill.range * drill.range;
  const parallels = drill.infinite ? over * 2 + 1 : 1;
  const durationTicks = Math.max(1, Math.floor(((64 * chunks) >> (drill.minTier - 1)) / 2 ** tier));
  const freshLitres = chunks * Math.floor(reading * speed) * parallels;
  const life = drill.infinite ? undefined : fieldLife(reading, speed, deposit?.decreaseAmount ?? DEFAULT_DECREASE, durationTicks);
  const averaged = !drill.infinite && settings[RATE_CONTROL_ID] === LIFE_AVERAGE;
  return {
    deposit,
    drains: !drill.infinite,
    averaged,
    freshLitres,
    /** Ticks until a fresh field is dry, and what it gives in all. Absent when it never is, or unknown. */
    lifeTicks: life?.ticks,
    totalLitres: life ? life.litresPerChunk * chunks : undefined,
    tier: GT_VOLTAGE_TIERS[tier].tier,
    minimumTier: GT_VOLTAGE_TIERS[drill.minTier].tier,
    minimumEuPerTick: 7 * 4 ** drill.minTier,
    eut: 7 * 4 ** tier,
    durationTicks,
    reading,
    speed,
    chunks,
    parallels,
    litres: averaged ? freshLitres / 2 : freshLitres,
  };
}

/**
 * A chunk's life on a draining rig: it stops once an operation would pump under a litre
 * (reading x speed below 1), and its output falls in a straight line until then.
 */
export function fieldLife(reading: number, speed: number, decrease: number | undefined, cycleTicks: number) {
  if (!decrease || !(reading * speed >= 1)) return undefined;
  const operations = Math.ceil((DIVIDER * (reading - 1 / speed)) / (decrease * speed));
  return {
    ticks: operations * cycleTicks,
    litresPerChunk: Math.round((operations * (reading * speed + 1)) / 2),
  };
}

/** The recipe this card runs: the rig's litres a cycle, floored at the rig's own tier. */
export function applyDrillSettings(
  recipe: Recipe,
  node: Partial<Pick<FactoryNode, "overclockTier" | "hatchVoltageTier" | "machineConfigTiers">>,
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

/** Ticks as a player would say them: minutes under an hour, hours under two days, then days. */
export function formatFieldLife(ticks: number): string {
  const hours = ticks / 72000;
  const say = (value: number, unit: string) => `${value >= 10 ? Math.round(value) : Math.round(value * 10) / 10} ${unit}`;
  if (hours < 1) return say(hours * 60, "min");
  return hours < 48 ? say(hours, "h") : say(hours / 24, "days");
}

/** Every dimension that holds the fluid, on an average chunk under this card's rig and hatch. */
export function getDimensionOutlook(
  recipe: Pick<Recipe, "metadata">,
  node: Partial<Pick<FactoryNode, "overclockTier" | "hatchVoltageTier" | "machineConfigTiers">>,
) {
  return getDeposits(recipe).map((deposit) => {
    const stats = getDrillStats(recipe, {
      ...node,
      machineConfigTiers: {
        ...node.machineConfigTiers,
        [DIMENSION_CONTROL_ID]: slug(deposit.abbr),
        [READING_SETTING_ID]: "",
        [RATE_CONTROL_ID]: "",
      },
    });
    return {
      dimension: deposit.dimension,
      reading: stats.reading,
      litresPerSecond: (stats.freshLitres * 20) / stats.durationTicks,
      drains: stats.drains,
      lifeTicks: stats.lifeTicks,
    };
  });
}
