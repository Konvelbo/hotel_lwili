"use client";

import { RiCalendarEventLine } from "@remixicon/react";
import { addDays, format, isToday } from "date-fns";
import { fr } from "date-fns/locale";
import { useMemo } from "react";

import {
  AgendaDaysToShow,
  type CalendarEvent,
  EventItem,
  getAgendaEventsForDay,
} from "@/components/event-calendar";

interface AgendaViewProps {
  currentDate: Date;
  events: CalendarEvent[];
  onEventSelect: (event: CalendarEvent) => void;
}

export function AgendaView({
  currentDate,
  events,
  onEventSelect,
}: AgendaViewProps) {
  const days = useMemo(() => {
    return Array.from({ length: AgendaDaysToShow }, (_, i) =>
      addDays(new Date(currentDate), i),
    );
  }, [currentDate]);

  const handleEventClick = (event: CalendarEvent, e: React.MouseEvent) => {
    e.stopPropagation();
    onEventSelect(event);
  };

  const hasEvents = days.some(
    (day) => getAgendaEventsForDay(events, day).length > 0,
  );

  return (
    <div className="border-t border-stone-200 px-4 sm:px-6">
      {!hasEvents ? (
        <div className="flex min-h-[55svh] flex-col items-center justify-center py-16 text-center">
          <RiCalendarEventLine
            className="mb-3 text-stone-400"
            size={32}
          />
          <h3 className="font-serif text-xl font-medium text-[#181513]">
            Aucun séjour planifié
          </h3>
          <p className="mt-1 font-sans text-sm text-stone-500">
            Toutes les chambres de cette catégorie sont libres sur cette période.
          </p>
        </div>
      ) : (
        days.map((day) => {
          const dayEvents = getAgendaEventsForDay(events, day);

          if (dayEvents.length === 0) return null;

          return (
            <div
              className="relative my-10 border-t border-stone-200"
              key={day.toISOString()}
            >
              <span
                className="-top-3 absolute left-0 flex h-6 items-center bg-white pe-4 font-sans text-[11px] uppercase tracking-[0.1em] text-stone-500 tabular-nums data-today:font-semibold data-today:text-[#b45309]"
                data-today={isToday(day) || undefined}
              >
                {format(day, "EEEE d MMMM", { locale: fr })}
              </span>
              <div className="mt-6 space-y-2">
                {dayEvents.map((event) => (
                  <EventItem
                    event={event}
                    key={event.id}
                    onClick={(e) => handleEventClick(event, e)}
                    view="agenda"
                  />
                ))}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
