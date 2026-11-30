import { isSameDay } from "date-fns";

import type {
  CalendarEvent,
  EventColor,
} from "@/components/event-calendar";

/**
 * Classes visuelles par statut / couleur (charte Hôtel Lwili 0px strict)
 */
export function getEventColorClasses(color?: EventColor | string): string {
  const eventColor = color || "sky";

  switch (eventColor) {
    case "sky":
      return "bg-sky-100/90 hover:bg-sky-200/80 text-sky-950 border-l-2 border-sky-600";
    case "amber":
      return "bg-amber-100/90 hover:bg-amber-200/80 text-amber-950 border-l-2 border-amber-600";
    case "violet":
      return "bg-violet-100/90 hover:bg-violet-200/80 text-violet-950 border-l-2 border-violet-600";
    case "rose":
      return "bg-rose-100/90 hover:bg-rose-200/80 text-rose-950 border-l-2 border-rose-600";
    case "emerald":
      return "bg-emerald-100/90 hover:bg-emerald-200/80 text-emerald-950 border-l-2 border-emerald-700";
    case "orange":
      return "bg-orange-100/90 hover:bg-orange-200/80 text-orange-950 border-l-2 border-orange-600";
    default:
      return "bg-sky-100/90 hover:bg-sky-200/80 text-sky-950 border-l-2 border-sky-600";
  }
}

/**
 * Règle stricte 0px border-radius sur tout le site Hôtel Lwili.
 */
export function getBorderRadiusClasses(
  _isFirstDay: boolean,
  _isLastDay: boolean,
): string {
  return "rounded-none";
}

export function isMultiDayEvent(event: CalendarEvent): boolean {
  const eventStart = new Date(event.start);
  const eventEnd = new Date(event.end);
  return (
    Boolean(event.allDay) ||
    eventStart.getFullYear() !== eventEnd.getFullYear() ||
    eventStart.getMonth() !== eventEnd.getMonth() ||
    eventStart.getDate() !== eventEnd.getDate()
  );
}

export function getEventsForDay(
  events: CalendarEvent[],
  day: Date,
): CalendarEvent[] {
  return events
    .filter((event) => {
      const eventStart = new Date(event.start);
      return isSameDay(day, eventStart);
    })
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
}

export function sortEvents(events: CalendarEvent[]): CalendarEvent[] {
  return [...events].sort((a, b) => {
    const aIsMultiDay = isMultiDayEvent(a);
    const bIsMultiDay = isMultiDayEvent(b);

    if (aIsMultiDay && !bIsMultiDay) return -1;
    if (!aIsMultiDay && bIsMultiDay) return 1;

    return new Date(a.start).getTime() - new Date(b.start).getTime();
  });
}

export function getSpanningEventsForDay(
  events: CalendarEvent[],
  day: Date,
): CalendarEvent[] {
  return events.filter((event) => {
    if (!isMultiDayEvent(event)) return false;

    const eventStart = new Date(event.start);
    const eventEnd = new Date(event.end);

    return (
      !isSameDay(day, eventStart) &&
      (isSameDay(day, eventEnd) || (day > eventStart && day < eventEnd))
    );
  });
}

export function getAllEventsForDay(
  events: CalendarEvent[],
  day: Date,
): CalendarEvent[] {
  return events.filter((event) => {
    const eventStart = new Date(event.start);
    const eventEnd = new Date(event.end);
    return (
      isSameDay(day, eventStart) ||
      isSameDay(day, eventEnd) ||
      (day > eventStart && day < eventEnd)
    );
  });
}

export function getAgendaEventsForDay(
  events: CalendarEvent[],
  day: Date,
): CalendarEvent[] {
  return events
    .filter((event) => {
      const eventStart = new Date(event.start);
      const eventEnd = new Date(event.end);
      return (
        isSameDay(day, eventStart) ||
        isSameDay(day, eventEnd) ||
        (day > eventStart && day < eventEnd)
      );
    })
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
}

export function addHoursToDate(date: Date, hours: number): Date {
  const result = new Date(date);
  result.setHours(result.getHours() + hours);
  return result;
}
