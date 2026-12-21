export const DEFAULT_SCHEDULE_SLOTS = [
  {
    timeLabel: "06:30",
    defaultContent: "起床与晨间准备",
    color: "violet",
    sortOrder: 10,
  },
  {
    timeLabel: "07:30",
    defaultContent: "晨间安排",
    color: "blue",
    sortOrder: 20,
  },
  {
    timeLabel: "08:30",
    defaultContent: "上午安排",
    color: "emerald",
    sortOrder: 30,
  },
  {
    timeLabel: "12:30",
    defaultContent: "午餐与休息",
    color: "amber",
    sortOrder: 40,
  },
  {
    timeLabel: "14:00",
    defaultContent: "下午安排",
    color: "blue",
    sortOrder: 50,
  },
  {
    timeLabel: "18:30",
    defaultContent: "晚餐与休息",
    color: "rose",
    sortOrder: 60,
  },
  {
    timeLabel: "20:00",
    defaultContent: "晚间安排",
    color: "violet",
    sortOrder: 70,
  },
  {
    timeLabel: "22:30",
    defaultContent: "睡前准备",
    color: "slate",
    sortOrder: 80,
  },
] as const;

export const SESSION_COOKIE_NAME = "lifeinplan_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
