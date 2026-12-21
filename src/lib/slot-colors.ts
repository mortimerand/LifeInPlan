import type { SlotColor } from "@contracts/templates";

export const slotColorMeta: Record<
  SlotColor,
  {
    label: string;
    swatch: string;
    selected: string;
    border: string;
    surface: string;
    text: string;
  }
> = {
  violet: {
    label: "紫色",
    swatch: "bg-violet-500",
    selected: "ring-violet-500",
    border: "border-l-violet-400",
    surface: "bg-violet-50/55",
    text: "text-violet-700",
  },
  blue: {
    label: "蓝色",
    swatch: "bg-blue-500",
    selected: "ring-blue-500",
    border: "border-l-blue-400",
    surface: "bg-blue-50/60",
    text: "text-blue-700",
  },
  emerald: {
    label: "绿色",
    swatch: "bg-emerald-500",
    selected: "ring-emerald-500",
    border: "border-l-emerald-400",
    surface: "bg-emerald-50/60",
    text: "text-emerald-700",
  },
  amber: {
    label: "琥珀色",
    swatch: "bg-amber-500",
    selected: "ring-amber-500",
    border: "border-l-amber-400",
    surface: "bg-amber-50/65",
    text: "text-amber-700",
  },
  rose: {
    label: "玫红色",
    swatch: "bg-rose-500",
    selected: "ring-rose-500",
    border: "border-l-rose-400",
    surface: "bg-rose-50/60",
    text: "text-rose-700",
  },
  slate: {
    label: "灰色",
    swatch: "bg-slate-500",
    selected: "ring-slate-500",
    border: "border-l-slate-400",
    surface: "bg-slate-50/75",
    text: "text-slate-700",
  },
};
