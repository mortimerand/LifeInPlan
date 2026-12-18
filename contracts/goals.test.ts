import { describe, expect, it } from "vitest";
import {
  cascadeConfirmMessage,
  childrenStatusForRestore,
  requiresChildrenConfirmation,
} from "./goals";

describe("goal cascade rules", () => {
  it("requires confirmation only when ending a goal with active children", () => {
    expect(requiresChildrenConfirmation("completed", 2)).toBe(true);
    expect(requiresChildrenConfirmation("abandoned", 1)).toBe(true);
    expect(requiresChildrenConfirmation("completed", 0)).toBe(false);
    expect(requiresChildrenConfirmation("abandoned", 0)).toBe(false);
    expect(requiresChildrenConfirmation("active", 3)).toBe(false);
  });

  it("restores children only from the goal's previous ended status", () => {
    expect(childrenStatusForRestore("completed")).toBe("completed");
    expect(childrenStatusForRestore("abandoned")).toBe("abandoned");
    expect(childrenStatusForRestore("active")).toBeNull();
  });

  it("tells the user exactly how many children will be cascaded", () => {
    expect(cascadeConfirmMessage(2)).toContain("2 条未完成的子待办");
    expect(cascadeConfirmMessage(2)).toContain("是否继续");
  });
});
