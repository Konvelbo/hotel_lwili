"use client";

import { useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import {
  type CalendarEvent,
  type EventColor,
  EventCalendar,
} from "@/components/event-calendar";
import {
  addDaysIso,
  getTodayInOuagadougou,
  parseIsoDateUtc,
} from "@/lib/booking/dates";
import { LWILI_HOTEL_CONFIG } from "@/lib/booking/lwili-catalog";
import { CalendarFilterBar } from "./CalendarFilterBar";
import { PublicSelectionBanner } from "./PublicSelectionBanner";
import {
  buildDefaultLwiliEvents,
  LWILI_ROOM_CATEGORIES,
} from "./lwili-calendar-data";

export interface HotelCalendarProps {
  mode?: "public" | "admin";
  events?: CalendarEvent[];
  onEventAdd?: (event: CalendarEvent) => void;
  onEventUpdate?: (event: CalendarEvent) => void;
  onEventDelete?: (eventId: string) => void;
  initialRoomSlug?: string;
}

export function HotelCalendar({
  mode = "public",
  events: controlledEvents,
  onEventAdd,
  onEventUpdate,
  onEventDelete,
  initialRoomSlug = "all",
}: HotelCalendarProps) {
  const [internalEvents, setInternalEvents] = useState<CalendarEvent[]>(() =>
    buildDefaultLwiliEvents(mode),
  );
  const [selectedRoomSlug, setSelectedRoomSlug] =
    useState<string>(initialRoomSlug);
  const [pickedDate, setPickedDate] = useState<Date | null>(null);
  const [pickedNights, setPickedNights] = useState<number>(2);
  const [inspectedPublicEvent, setInspectedPublicEvent] =
    useState<CalendarEvent | null>(null);

  const convexUrl = ((import.meta as any).env?.VITE_CONVEX_URL as string) || "";
  const hasLiveConvex =
    convexUrl.startsWith("https://") &&
    !convexUrl.includes("placeholder") &&
    !convexUrl.includes("lwili.convex.cloud");

  const todayIso = getTodayInOuagadougou();
  const calendarWindow = useMemo(
    () => ({
      fromDate: addDaysIso(todayIso, -30),
      toDate: addDaysIso(todayIso, 365),
    }),
    [todayIso],
  );

  const convexPublicEvents = useQuery(
    api.planning.getPublicCalendarEvents,
    mode === "public" && !controlledEvents && hasLiveConvex
      ? {
          hotelSlug: LWILI_HOTEL_CONFIG.slug,
          fromDate: calendarWindow.fromDate,
          toDate: calendarWindow.toDate,
        }
      : "skip",
  );

  const mappedConvexPublicEvents = useMemo<CalendarEvent[] | null>(() => {
    if (!convexPublicEvents) return null;
    return convexPublicEvents.map((ev) => ({
      id: ev.id,
      title: ev.title,
      description:
        ev.status === "manual_block"
          ? "Indisponible (entretien planifié)"
          : "Hébergement réservé — sélectionnez une autre date ou une autre catégorie.",
      start: parseIsoDateUtc(ev.startDate),
      end: parseIsoDateUtc(ev.endDate),
      allDay: true,
      color: (ev.color as EventColor) || "emerald",
      location: ev.location,
      roomTypeSlug: ev.roomTypeSlug,
      roomNumber: ev.roomNumber,
      status: ev.status,
    }));
  }, [convexPublicEvents]);

  const activeEvents =
    controlledEvents ?? mappedConvexPublicEvents ?? internalEvents;

  const filteredEvents = useMemo(() => {
    if (selectedRoomSlug === "all") return activeEvents;
    return activeEvents.filter(
      (ev) => !ev.roomTypeSlug || ev.roomTypeSlug === selectedRoomSlug,
    );
  }, [activeEvents, selectedRoomSlug]);

  const currentRoomCategory =
    LWILI_ROOM_CATEGORIES.find((r) => r.slug === selectedRoomSlug) ??
    LWILI_ROOM_CATEGORIES[0];

  const handleAdd = (event: CalendarEvent) => {
    if (onEventAdd) {
      onEventAdd(event);
    } else {
      setInternalEvents((prev) => [...prev, event]);
    }
  };

  const handleUpdate = (updated: CalendarEvent) => {
    if (onEventUpdate) {
      onEventUpdate(updated);
    } else {
      setInternalEvents((prev) =>
        prev.map((ev) => (ev.id === updated.id ? updated : ev)),
      );
    }
  };

  const handleDelete = (eventId: string) => {
    if (onEventDelete) {
      onEventDelete(eventId);
    } else {
      setInternalEvents((prev) => prev.filter((ev) => ev.id !== eventId));
    }
  };

  return (
    <div className="space-y-5 font-sans">
      <CalendarFilterBar
        categories={LWILI_ROOM_CATEGORIES}
        mode={mode}
        onSelectRoomSlug={setSelectedRoomSlug}
        selectedRoomSlug={selectedRoomSlug}
      />

      {mode === "public" && (
        <PublicSelectionBanner
          currentRoomCategory={currentRoomCategory}
          inspectedEvent={inspectedPublicEvent}
          onChangeNights={setPickedNights}
          onCloseInspectedEvent={() => setInspectedPublicEvent(null)}
          pickedDate={pickedDate}
          pickedNights={pickedNights}
          selectedRoomSlug={selectedRoomSlug}
        />
      )}

      <EventCalendar
        disableDragAndDrop={mode === "public"}
        events={filteredEvents}
        initialView="month"
        newEventLabel="Nouvelle réservation"
        onEmptyDateClick={(date) => {
          setPickedDate(date);
          setInspectedPublicEvent(null);
        }}
        onEventAdd={handleAdd}
        onEventClickCustom={
          mode === "public"
            ? (event) => setInspectedPublicEvent(event)
            : undefined
        }
        onEventDelete={handleDelete}
        onEventUpdate={handleUpdate}
        readOnly={mode === "public"}
      />
    </div>
  );
}
