"use client";

import { cn } from "@/lib/utils";
import type { HotelRoomCategoryOption } from "./lwili-calendar-data";

interface CalendarFilterBarProps {
  mode: "public" | "admin";
  categories: HotelRoomCategoryOption[];
  selectedRoomSlug: string;
  onSelectRoomSlug: (slug: string) => void;
}

export function CalendarFilterBar({
  mode,
  categories,
  selectedRoomSlug,
  onSelectRoomSlug,
}: CalendarFilterBarProps) {
  const legendItems =
    mode === "admin"
      ? [
          { colorClass: "bg-emerald-500", label: "Confirmée" },
          { colorClass: "bg-amber-400", label: "En attente" },
          { colorClass: "bg-sky-500", label: "Arrivé" },
          { colorClass: "bg-violet-500", label: "Bloquée / Maintenance" },
          { colorClass: "bg-rose-500", label: "Annulée" },
        ]
      : [
          { colorClass: "bg-emerald-500", label: "Séjour confirmé" },
          { colorClass: "bg-sky-500", label: "En cours de séjour" },
          { colorClass: "bg-amber-400", label: "Option en cours" },
          { colorClass: "bg-violet-500", label: "Entretien / Bloqué" },
        ];

  return (
    <div className="flex flex-col gap-4 border border-stone-200 bg-white p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        {categories.map((cat) => {
          const isActive = selectedRoomSlug === cat.slug;
          return (
            <button
              className={cn(
                "cursor-pointer rounded-none border px-3.5 py-2 text-xs font-medium uppercase tracking-[0.09em] transition-colors",
                isActive
                  ? "border-[#181513] bg-[#181513] text-white"
                  : "border-stone-200 bg-[#FBF9F6] text-stone-700 hover:border-[#181513] hover:text-[#181513]",
              )}
              key={cat.slug}
              onClick={() => onSelectRoomSlug(cat.slug)}
              type="button"
            >
              <span>{cat.shortLabel}</span>
              <span
                className={cn(
                  "ml-1.5 text-[11px] tabular-nums",
                  isActive ? "text-amber-300" : "text-stone-600",
                )}
              >
                ({cat.unitsCount})
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-stone-600">
        {legendItems.map((item) => (
          <div className="flex items-center gap-1.5" key={item.label}>
            <span
              className={cn("inline-block h-2.5 w-2.5 rounded-none", item.colorClass)}
            />
            <span>{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
