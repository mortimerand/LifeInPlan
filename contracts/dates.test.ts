import { describe, expect, it } from "vitest";
import {
  addDays,
  canEditPlanContentOn,
  canTogglePlanSlot,
  getPlanDateState,
  isBeyondTomorrow,
  isDateKey,
  localDateKey,
  tomorrowKey,
} from "./dates";

describe("local plan dates", () => {
  it("uses the user's timezone rather than the UTC calendar date", () => {
    const instant = new Date("2026-12-17T16:00:00.000Z");
    expect(localDateKey(instant, "Asia/Shanghai")).toBe("2026-12-18");
    expect(localDateKey(instant, "UTC")).toBe("2026-12-17");
  });

  it("validates real YYYY-MM-DD dates", () => {
    expect(isDateKey("2026-02-28")).toBe(true);
    expect(isDateKey("2026-02-30")).toBe(false);
    expect(isDateKey("18/12/2026")).toBe(false);
  });

  it("adds days across month and leap-year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
  });

  it("classifies future/today/past states", () => {
    expect(getPlanDateState("2026-12-19", "2026-12-18")).toBe("future");
    expect(getPlanDateState("2026-12-18", "2026-12-18")).toBe("today");
    expect(getPlanDateState("2026-12-17", "2026-12-18")).toBe("past");
  });

  it("only allows editing tomorrow's content", () => {
    expect(tomorrowKey("2026-12-18")).toBe("2026-12-19");
    expect(canEditPlanContentOn("2026-12-19", "2026-12-18")).toBe(true);
    expect(canEditPlanContentOn("2026-12-18", "2026-12-18")).toBe(false);
    expect(canEditPlanContentOn("2026-12-17", "2026-12-18")).toBe(false);
    expect(canEditPlanContentOn("2026-12-20", "2026-12-18")).toBe(false);
  });

  it("rejects dates beyond tomorrow as out of scope", () => {
    expect(isBeyondTomorrow("2026-12-19", "2026-12-18")).toBe(false);
    expect(isBeyondTomorrow("2026-12-20", "2026-12-18")).toBe(true);
    expect(isBeyondTomorrow("2026-12-17", "2026-12-18")).toBe(false);
  });

  it("only allows toggling slots today", () => {
    expect(canTogglePlanSlot("today")).toBe(true);
    expect(canTogglePlanSlot("future")).toBe(false);
    expect(canTogglePlanSlot("past")).toBe(false);
  });
});
