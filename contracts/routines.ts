export function sortRoutineDates(dates: string[]): string[] {
  return [...dates].sort();
}

export function validateRoutineDates(dates: string[]): string | null {
  return new Set(dates).size === dates.length ? null : "惯例日期不能重复";
}

export function nextRoutineDate(dates: string[], today: string): string | null {
  return sortRoutineDates(dates).find(date => date >= today) ?? null;
}

export function shouldGenerateRoutineDate(
  scheduledDate: string,
  today: string,
  recoveryDates: string[] = []
): boolean {
  return scheduledDate === today || recoveryDates.includes(scheduledDate);
}

export function validateGeneratedDatesRetained(
  generatedDates: string[],
  submittedDates: string[]
): string | null {
  const submitted = new Set(submittedDates);
  return generatedDates.some(date => !submitted.has(date))
    ? "已生成待办的日期不能移除"
    : null;
}
