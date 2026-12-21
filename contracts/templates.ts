export const SLOT_COLORS = [
  "violet",
  "blue",
  "emerald",
  "amber",
  "rose",
  "slate",
] as const;
export type SlotColor = (typeof SLOT_COLORS)[number];
export const DEFAULT_SLOT_COLOR: SlotColor = "violet";

const TIME = "(?:[01]\\d|2[0-3]):[0-5]\\d";
const TIME_LABEL_PATTERN = new RegExp(`^${TIME}(?: – ${TIME})?$`);

export function normalizeTimeLabel(value: string): string | null {
  const normalized = value.trim().replace(/\s*[-–—~～]\s*/g, " – ");
  return TIME_LABEL_PATTERN.test(normalized) ? normalized : null;
}

export function timeLabelParts(value: string): {
  start: string;
  end: string;
} {
  const normalized = normalizeTimeLabel(value);
  if (!normalized) return { start: value, end: "" };
  const [start, end = ""] = normalized.split(" – ");
  return { start, end };
}

export function validateTemplateSlotIds(
  existingIds: string[],
  submittedIds: (string | undefined)[]
): string | null {
  const ids = submittedIds.filter((id): id is string => Boolean(id));
  if (new Set(ids).size !== ids.length) return "时段不能重复";
  const submitted = new Set(ids);
  if (existingIds.some(id => !submitted.has(id))) {
    return "已有时段只能停用，不能删除";
  }
  const existing = new Set(existingIds);
  if (ids.some(id => !existing.has(id))) return "时段不属于该模板";
  return null;
}

export function reconcileFuturePlanSlots(
  existingTemplateSlots: { id: string; enabled: boolean }[],
  existingPlanSlotIds: string[],
  submittedSlots: { id?: string; enabled: boolean }[]
) {
  const planSlotByTemplate = new Map<string, string>();
  existingTemplateSlots
    .filter(slot => slot.enabled)
    .forEach((slot, index) => {
      const planSlotId = existingPlanSlotIds[index];
      if (planSlotId) planSlotByTemplate.set(slot.id, planSlotId);
    });

  const retainedPlanSlotIds = new Set<string>();
  const slots = submittedSlots
    .map((slot, inputIndex) => ({ ...slot, inputIndex }))
    .filter(slot => slot.enabled)
    .map(slot => {
      const planSlotId = slot.id ? planSlotByTemplate.get(slot.id) : undefined;
      if (planSlotId) retainedPlanSlotIds.add(planSlotId);
      return { inputIndex: slot.inputIndex, planSlotId };
    });

  return {
    slots,
    removedPlanSlotIds: existingPlanSlotIds.filter(
      id => !retainedPlanSlotIds.has(id)
    ),
  };
}
