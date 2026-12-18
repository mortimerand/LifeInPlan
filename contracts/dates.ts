import type { PlanDateState } from "./types";
import { DEFAULT_TIMEZONE } from "./types";

export const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isDateKey(value: string): boolean {
  if (!DATE_KEY_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function localDateKey(
  instant = new Date(),
  timeZone = DEFAULT_TIMEZONE
): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function addDays(dateKey: string, amount: number): string {
  if (!isDateKey(dateKey)) throw new Error("Invalid local date");
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export function getPlanDateState(
  planDate: string,
  today: string
): PlanDateState {
  if (planDate > today) return "future";
  if (planDate < today) return "past";
  return "today";
}

export function tomorrowKey(today: string): string {
  return addDays(today, 1);
}

export function isBeyondTomorrow(planDate: string, today: string): boolean {
  return planDate > addDays(today, 1);
}

export function canEditPlanContentOn(planDate: string, today: string): boolean {
  return planDate === addDays(today, 1);
}

export function canTogglePlanSlot(state: PlanDateState): boolean {
  return state === "today";
}

export function formatChineseDate(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  return new Intl.DateTimeFormat("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "long",
    timeZone: "UTC",
  }).format(date);
}
