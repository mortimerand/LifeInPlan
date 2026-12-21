import { describe, expect, it } from "vitest";
import {
  nextRoutineDate,
  shouldGenerateRoutineDate,
  sortRoutineDates,
  validateGeneratedDatesRetained,
  validateRoutineDates,
} from "./routines";

describe("routine rules", () => {
  it("sorts dates and finds the next date without returning past dates", () => {
    expect(sortRoutineDates(["2027-03-01", "2027-01-01"])).toEqual([
      "2027-01-01",
      "2027-03-01",
    ]);
    expect(
      nextRoutineDate(["2026-01-01", "2026-12-20", "2027-01-01"], "2026-12-20")
    ).toBe("2026-12-20");
    expect(nextRoutineDate(["2026-01-01"], "2026-12-20")).toBeNull();
  });

  it("rejects duplicate dates", () => {
    expect(validateRoutineDates(["2027-01-01", "2027-01-02"])).toBeNull();
    expect(validateRoutineDates(["2027-01-01", "2027-01-01"])).toBe(
      "惯例日期不能重复"
    );
  });

  it("generates today's instance but does not backfill arbitrary past dates", () => {
    expect(shouldGenerateRoutineDate("2026-12-20", "2026-12-20")).toBe(true);
    expect(shouldGenerateRoutineDate("2026-12-19", "2026-12-20")).toBe(false);
    expect(shouldGenerateRoutineDate("2026-12-21", "2026-12-20")).toBe(false);
  });

  it("allows recovery only for explicitly failed dates", () => {
    expect(
      shouldGenerateRoutineDate("2026-12-19", "2026-12-20", ["2026-12-19"])
    ).toBe(true);
    expect(
      shouldGenerateRoutineDate("2026-12-18", "2026-12-20", ["2026-12-19"])
    ).toBe(false);
  });

  it("protects generated dates while allowing ungenerated dates to be removed", () => {
    expect(
      validateGeneratedDatesRetained(["2026-12-20"], ["2026-12-20"])
    ).toBeNull();
    expect(validateGeneratedDatesRetained([], [])).toBeNull();
    expect(validateGeneratedDatesRetained(["2026-12-20"], [])).toBe(
      "已生成待办的日期不能移除"
    );
  });
});
