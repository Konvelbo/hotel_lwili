"use client";

import { format, isSameDay } from "date-fns";
import { fr } from "date-fns/locale";
import { XIcon } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";

import {
  type CalendarEvent,
  EventItem,
} from "@/components/event-calendar";

interface EventsPopupProps {
  date: Date;
  events: CalendarEvent[];
  position: { top: number; left: number };
  onClose: () => void;
  onEventSelect: (event: CalendarEvent) => void;
}

export function EventsPopup({
  date,
  events,
  position,
  onClose,
  onEventSelect,
}: EventsPopupProps) {
  const popupRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        popupRef.current &&
        !popupRef.current.contains(event.target as Node)
      ) {
        onClose();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [onClose]);

  useEffect(() => {
    const handleEscKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscKey);
    return () => {
      document.removeEventListener("keydown", handleEscKey);
    };
  }, [onClose]);

  const handleEventClick = (event: CalendarEvent) => {
    onEventSelect(event);
    onClose();
  };

  const adjustedPosition = useMemo(() => {
    const positionCopy = { ...position };

    if (popupRef.current) {
      const rect = popupRef.current.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      if (positionCopy.left + rect.width > viewportWidth) {
        positionCopy.left = Math.max(0, viewportWidth - rect.width);
      }

      if (positionCopy.top + rect.height > viewportHeight) {
        positionCopy.top = Math.max(0, viewportHeight - rect.height);
      }
    }

    return positionCopy;
  }, [position]);

  return (
    <div
      className="absolute z-50 max-h-96 w-80 overflow-auto rounded-none border border-stone-200 bg-white shadow-lg"
      ref={popupRef}
      style={{
        left: `${adjustedPosition.left}px`,
        top: `${adjustedPosition.top}px`,
      }}
    >
      <div className="sticky top-0 flex items-center justify-between border-b border-stone-200 bg-white p-3">
        <h3 className="font-serif text-sm font-medium capitalize text-[#181513]">
          {format(date, "d MMMM yyyy", { locale: fr })}
        </h3>
        <button
          aria-label="Fermer"
          className="rounded-none p-1 hover:bg-stone-100"
          onClick={onClose}
          type="button"
        >
          <XIcon className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-2 p-3">
        {events.length === 0 ? (
          <div className="py-2 font-sans text-sm text-stone-500">
            Aucun événement
          </div>
        ) : (
          events.map((event) => {
            const eventStart = new Date(event.start);
            const eventEnd = new Date(event.end);
            const isFirstDay = isSameDay(date, eventStart);
            const isLastDay = isSameDay(date, eventEnd);

            return (
              <div
                className="cursor-pointer"
                key={event.id}
                onClick={() => handleEventClick(event)}
              >
                <EventItem
                  event={event}
                  isFirstDay={isFirstDay}
                  isLastDay={isLastDay}
                  view="agenda"
                />
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
