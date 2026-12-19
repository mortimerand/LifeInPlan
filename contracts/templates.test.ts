import { describe, expect, it } from "vitest";
import {
  normalizeTimeLabel,
  reconcileTomorrowPlanSlots,
  timeLabelParts,
  validateTemplateSlotIds,
} from "./templates";

describe("schedule template rules", () => {
  it("normalizes single times and time ranges", () => {
    expect(normalizeTimeLabel("06:30")).toBe("06:30");
    expect(normalizeTimeLabel(" 06:30-07:00 ")).toBe("06:30 – 07:00");
    expect(normalizeTimeLabel("06:30 ～ 07:00")).toBe("06:30 – 07:00");
    expect(normalizeTimeLabel("25:00")).toBeNull();
    expect(normalizeTimeLabel("早上")).toBeNull();
  });

  it("splits labels for the editor", () => {
    expect(timeLabelParts("06:30")).toEqual({ start: "06:30", end: "" });
    expect(timeLabelParts("06:30 – 07:00")).toEqual({
      start: "06:30",
      end: "07:00",
    });
  });

  it("allows editing and disabling but rejects deleted or foreign slots", () => {
    expect(
      validateTemplateSlotIds(["a", "b"], ["b", undefined, "a"])
    ).toBeNull();
    expect(validateTemplateSlotIds(["a", "b"], ["a"])).toBe(
      "已有时段只能停用，不能删除"
    );
    expect(validateTemplateSlotIds(["a"], ["a", "a"])).toBe("时段不能重复");
    expect(validateTemplateSlotIds(["a"], ["a", "b"])).toBe("时段不属于该模板");
  });

  it("keeps tomorrow's plan slot identities when template slots are reordered", () => {
    expect(
      reconcileTomorrowPlanSlots(
        [
          { id: "template-a", enabled: true },
          { id: "template-b", enabled: true },
        ],
        ["plan-a", "plan-b"],
        [
          { id: "template-b", enabled: true },
          { id: "template-a", enabled: true },
        ]
      )
    ).toEqual({
      slots: [
        { inputIndex: 0, planSlotId: "plan-b" },
        { inputIndex: 1, planSlotId: "plan-a" },
      ],
      removedPlanSlotIds: [],
    });
  });

  it("adds enabled slots to tomorrow and removes disabled slots", () => {
    expect(
      reconcileTomorrowPlanSlots(
        [
          { id: "template-a", enabled: true },
          { id: "template-b", enabled: true },
        ],
        ["plan-a", "plan-b"],
        [
          { id: "template-a", enabled: false },
          { enabled: true },
          { id: "template-b", enabled: true },
        ]
      )
    ).toEqual({
      slots: [
        { inputIndex: 1, planSlotId: undefined },
        { inputIndex: 2, planSlotId: "plan-b" },
      ],
      removedPlanSlotIds: ["plan-a"],
    });
  });
});
