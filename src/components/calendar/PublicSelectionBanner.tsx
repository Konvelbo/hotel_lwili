"use client";

import { addDays, format } from "date-fns";
import { fr } from "date-fns/locale";
import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarCheck2, Info, Sparkles } from "lucide-react";

import type { CalendarEvent } from "@/components/event-calendar";
import { Button } from "@/components/ui/button";
import { addDaysIso, formatIsoDateUtc } from "@/lib/booking/dates";
import { formatXof } from "@/lib/booking/pricing";
import type { HotelRoomCategoryOption } from "./lwili-calendar-data";

interface PublicSelectionBannerProps {
  pickedDate: Date | null;
  pickedNights: number;
  onChangeNights: (nextNights: number) => void;
  selectedRoomSlug: string;
  currentRoomCategory: HotelRoomCategoryOption;
  inspectedEvent: CalendarEvent | null;
  onCloseInspectedEvent: () => void;
}

export function PublicSelectionBanner({
  pickedDate,
  pickedNights,
  onChangeNights,
  selectedRoomSlug,
  currentRoomCategory,
  inspectedEvent,
  onCloseInspectedEvent,
}: PublicSelectionBannerProps) {
  const pickedCheckInIso = pickedDate
    ? formatIsoDateUtc(pickedDate)
    : undefined;
  const pickedCheckOutIso = pickedCheckInIso
    ? addDaysIso(pickedCheckInIso, pickedNights)
    : undefined;
  const estimatedTotalXof = currentRoomCategory.priceXof * pickedNights;

  return (
    <div className="border border-stone-200 bg-white p-4 sm:p-5">
      {pickedDate && pickedCheckInIso && pickedCheckOutIso ? (
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-none border border-amber-700/20 bg-amber-50 text-[#b45309]">
              <CalendarCheck2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#b45309]">
                Date d'arrivée sélectionnée
              </p>
              <p className="mt-0.5 font-serif text-lg capitalize text-[#181513]">
                {format(pickedDate, "EEEE d MMMM yyyy", { locale: fr })}
                <span className="ml-2 font-sans text-xs font-normal normal-case text-stone-500 tabular-nums">
                  ({pickedNights} nuit{pickedNights > 1 ? "s" : ""} · départ le{" "}
                  {format(addDays(pickedDate, pickedNights), "d MMM", {
                    locale: fr,
                  })}
                  )
                </span>
              </p>
              <p className="mt-0.5 text-xs text-stone-500 tabular-nums">
                {currentRoomCategory.label} — estimation dès{" "}
                <strong className="font-semibold text-[#181513]">
                  {formatXof(estimatedTotalXof)}
                </strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center border border-stone-300 bg-[#FBF9F6]">
              <button
                aria-label="Diminuer le nombre de nuits"
                className="h-10 w-9 cursor-pointer text-sm font-medium text-[#181513] hover:bg-stone-200"
                onClick={() => onChangeNights(Math.max(1, pickedNights - 1))}
                type="button"
              >
                −
              </button>
              <span className="px-3 text-xs font-medium tabular-nums text-[#181513]">
                {pickedNights} nuit{pickedNights > 1 ? "s" : ""}
              </span>
              <button
                aria-label="Augmenter le nombre de nuits"
                className="h-10 w-9 cursor-pointer text-sm font-medium text-[#181513] hover:bg-stone-200"
                onClick={() => onChangeNights(Math.min(30, pickedNights + 1))}
                type="button"
              >
                +
              </button>
            </div>

            <Button asChild variant="terracotta">
              <Link
                search={{
                  chambre:
                    selectedRoomSlug === "all"
                      ? "suite-prestige"
                      : selectedRoomSlug,
                  checkIn: pickedCheckInIso,
                  checkOut: pickedCheckOutIso,
                }}
                to="/reservation"
              >
                <span>Réserver ces dates</span>
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5 text-xs text-stone-600 sm:text-sm">
            <Sparkles className="h-4 w-4 shrink-0 text-[#b45309]" />
            <span>
              Cliquez sur <strong>n'importe quelle case du calendrier</strong>{" "}
              pour présélectionner votre date d'arrivée et vérifier le tarif
              direct en FCFA.
            </span>
          </div>
          <span className="text-[11px] uppercase tracking-[0.1em] text-stone-600">
            Fuseau : Africa/Ouagadougou (UTC)
          </span>
        </div>
      )}

      {inspectedEvent && (
        <div className="mt-4 flex flex-col justify-between gap-2 border-t border-stone-200 pt-3 text-xs text-stone-700 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 shrink-0 text-[#b45309]" />
            <span>
              <strong>{inspectedEvent.title}</strong> —{" "}
              {inspectedEvent.description}
            </span>
          </div>
          <button
            className="cursor-pointer self-start text-[11px] font-medium uppercase tracking-[0.1em] text-stone-500 underline hover:text-[#181513] sm:self-auto"
            onClick={onCloseInspectedEvent}
            type="button"
          >
            Fermer
          </button>
        </div>
      )}
    </div>
  );
}
