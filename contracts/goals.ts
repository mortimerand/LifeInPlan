import type { ItemStatus } from "./types";

export function requiresChildrenConfirmation(
  targetStatus: ItemStatus,
  activeChildren: number
): boolean {
  return (
    (targetStatus === "completed" || targetStatus === "abandoned") &&
    activeChildren > 0
  );
}

export function childrenStatusForRestore(
  previousStatus: ItemStatus
): ItemStatus | null {
  return previousStatus === "active" ? null : previousStatus;
}

export function cascadeConfirmMessage(activeChildren: number): string {
  return `该目标下还有 ${activeChildren} 条未完成的子待办，继续修改将一并更新它们的状态，是否继续？`;
}
