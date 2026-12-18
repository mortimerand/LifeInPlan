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
