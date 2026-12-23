import type { Recipe, ResourceAmount } from "./types";

/*
 * Slots a machine adds to a recipe on the card (the Algae Pond's compost, the
 * Chemical Plant's spent catalyst carrier). Their templates ride in the
 * recipe's metadata so the server can fill in icons like any other slot.
 */
const KEY = "machineSlots";

export type MachineSlot = Pick<
  ResourceAmount,
  "kind" | "id" | "amount" | "displayName" | "dominantColor" | "modId" | "iconPath" | "iconAtlas"
>;

export function getMachineSlots(recipe: Pick<Recipe, "metadata">): MachineSlot[] {
  const slots = recipe.metadata?.[KEY];
  return Array.isArray(slots) ? (slots as MachineSlot[]) : [];
}

export function withMachineSlots(recipe: Recipe, slots: MachineSlot[]): Recipe {
  return { ...recipe, metadata: { ...recipe.metadata, [KEY]: slots } };
}

export function mapMachineSlots<T extends Pick<Recipe, "metadata">>(
  recipe: T,
  map: (slot: MachineSlot) => MachineSlot,
): T["metadata"] {
  const slots = getMachineSlots(recipe);
  return slots.length ? { ...recipe.metadata, [KEY]: slots.map(map) } : recipe.metadata;
}
