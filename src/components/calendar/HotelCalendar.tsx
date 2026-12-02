"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import {
  type CalendarEvent,
  type EventColor,
  EventCalendar,
} from "@/components/event-calendar";
import { addDaysIso, getTodayInOuagadougou } from "@/lib/booking/dates";
import { LWILI_HOTEL_CONFIG } from "@/lib/booking/lwili-catalog";
import {
  resolveCatalogRoomSlug,
  usePublicRoomStatus,
} from "@/lib/booking/use-public-room-status";
import { CalendarFilterBar } from "./CalendarFilterBar";
import { PublicSelectionBanner } from "./PublicSelectionBanner";
import {
  buildCalendarCategoriesFromRooms,
  buildCalendarStayDates,
  buildDefaultLwiliEvents,
  type HotelRoomCategoryOption,
} from "./lwili-calendar-data";

export interface HotelCalendarProps {
  mode?: "public" | "admin";
  events?: CalendarEvent[];
  categories?: HotelRoomCategoryOption[];
  isLoading?: boolean;
  readOnly?: boolean;
  onEventClickCustom?: (event: CalendarEvent) => void;
  onEventAdd?: (event: CalendarEvent) => void;
  onEventUpdate?: (event: CalendarEvent) => void;
  onEventDelete?: (eventId: string) => void;
  initialRoomSlug?: string;
}

export function HotelCalendar({
  mode = "public",
  events: controlledEvents,
  categories: controlledCategories,
  isLoading: controlledLoading = false,
  readOnly: controlledReadOnly,
  onEventClickCustom,
  onEventAdd,
  onEventUpdate,
  onEventDelete,
  initialRoomSlug = "all",
}: HotelCalendarProps) {
  const convexUrl = ((import.meta as any).env?.VITE_CONVEX_URL as string) || "";
  const hasLiveConvex =
    convexUrl.startsWith("https://") &&
    !convexUrl.includes("placeholder") &&
    !convexUrl.includes("lwili.convex.cloud");

  // Fallback local uniquement hors-ligne (jamais affiché quand Convex est actif pour éviter tout flash démo)
  const [offlineEvents, setOfflineEvents] = useState<CalendarEvent[]>(() =>
    hasLiveConvex ? [] : buildDefaultLwiliEvents(mode),
  );

  const { publishedStatuses } = usePublicRoomStatus();

  const resolvedCategories = useMemo<HotelRoomCategoryOption[]>(() => {
    if (controlledCategories && controlledCategories.length > 0) {
      return controlledCategories;
    }
    if (publishedStatuses.length > 0) {
      return buildCalendarCategoriesFromRooms(
        publishedStatuses.map((s) => ({
          slug: s.slug,
          nameFr: s.nameFr,
          category: s.category,
          priceXof: s.basePriceXof,
          unitsCount: s.totalRooms,
        })),
      );
    }
    return buildCalendarCategoriesFromRooms([]);
  }, [controlledCategories, publishedStatuses]);

  const mapInitialSlugToFilter = (rawSlug: string): string => {
    if (!rawSlug || rawSlug === "all") return "all";
    const directCat = resolvedCategories.find((c) => c.slug === rawSlug);
    if (directCat) return directCat.slug;
    const normalized = resolveCatalogRoomSlug(rawSlug, rawSlug) ?? rawSlug;
    const matchedFamily = resolvedCategories.find(
      (c) => c.slug !== "all" && c.memberSlugs?.includes(normalized),
    );
    return matchedFamily ? matchedFamily.slug : "all";
  };

  const [selectedRoomSlug, setSelectedRoomSlug] = useState<string>(() =>
    mapInitialSlugToFilter(initialRoomSlug),
  );

  useEffect(() => {
    if (initialRoomSlug && initialRoomSlug !== "all") {
      setSelectedRoomSlug(mapInitialSlugToFilter(initialRoomSlug));
    }
  }, [initialRoomSlug, resolvedCategories]);

  const [pickedDate, setPickedDate] = useState<Date | null>(null);
  const [pickedNights, setPickedNights] = useState<number>(2);
  const [inspectedPublicEvent, setInspectedPublicEvent] =
    useState<CalendarEvent | null>(null);

  const todayIso = getTodayInOuagadougou();
  const calendarWindow = useMemo(
    () => ({
      fromDate: addDaysIso(todayIso, -45),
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

  const isPublicSyncing =
    mode === "public" &&
    !controlledEvents &&
    hasLiveConvex &&
    convexPublicEvents === undefined;

  const isLoading = controlledLoading || isPublicSyncing;

  const mappedConvexPublicEvents = useMemo<CalendarEvent[] | null>(() => {
    if (!convexPublicEvents) return null;
    return convexPublicEvents.map((ev) => {
      const { start, end } = buildCalendarStayDates(ev.startDate, ev.endDate);
      const description =
        ev.status === "manual_block"
          ? `Indisponible (entretien du ${ev.startDate} au ${ev.endDate})`
          : ev.status === "room_occupied"
            ? "Hébergement actuellement occupé — vérifiez une autre date ou catégorie."
            : `Hébergement réservé du ${ev.startDate} au ${ev.endDate} (départ 12h00).`;
      return {
        id: ev.id,
        title: ev.title,
        description,
        start,
        end,
        allDay: true,
        color: (ev.color as EventColor) || "emerald",
        location: ev.location,
        roomTypeSlug: ev.roomTypeSlug,
        roomNumber: ev.roomNumber,
        status: ev.status,
      };
    });
  }, [convexPublicEvents]);

  // Jamais de fausses données démo quand Convex est actif : [] pendant la synchro puis données réelles
  const activeEvents =
    controlledEvents ??
    (hasLiveConvex ? (mappedConvexPublicEvents ?? []) : offlineEvents);

  const currentRoomCategory =
    resolvedCategories.find((r) => r.slug === selectedRoomSlug) ??
    resolvedCategories[0];

  const filteredEvents = useMemo(() => {
    if (selectedRoomSlug === "all") return activeEvents;
    const allowedSlugs = currentRoomCategory?.memberSlugs;
    return activeEvents.filter((ev) => {
      if (!ev.roomTypeSlug) return true;
      if (ev.roomTypeSlug === selectedRoomSlug) return true;
      if (allowedSlugs && allowedSlugs.includes(ev.roomTypeSlug)) return true;
      return false;
    });
  }, [activeEvents, selectedRoomSlug, currentRoomCategory]);

  const handleAdd = (event: CalendarEvent) => {
    if (onEventAdd) {
      onEventAdd(event);
    } else if (!hasLiveConvex) {
      setOfflineEvents((prev) => [...prev, event]);
    }
  };

  const handleUpdate = (updated: CalendarEvent) => {
    if (onEventUpdate) {
      onEventUpdate(updated);
    } else if (!hasLiveConvex) {
      setOfflineEvents((prev) =>
        prev.map((ev) => (ev.id === updated.id ? updated : ev)),
      );
    }
  };

  const handleDelete = (eventId: string) => {
    if (onEventDelete) {
      onEventDelete(eventId);
    } else if (!hasLiveConvex) {
      setOfflineEvents((prev) => prev.filter((ev) => ev.id !== eventId));
    }
  };

  const effectiveReadOnly =
    controlledReadOnly !== undefined ? controlledReadOnly : mode === "public";

  return (
    <div className="space-y-5 font-sans">
      <CalendarFilterBar
        categories={resolvedCategories}
        mode={mode}
        onSelectRoomSlug={setSelectedRoomSlug}
        selectedRoomSlug={selectedRoomSlug}
      />

      {isLoading && (
        <div
          aria-live="polite"
          className="flex items-center justify-between border border-stone-200 bg-white px-4 py-2.5 text-xs text-[#57534e]"
        >
          <span>Synchronisation des disponibilités en temps réel…</span>
          <span className="h-2 w-2 animate-pulse bg-[#b45309]" />
        </div>
      )}

      {mode === "public" && (
        <PublicSelectionBanner
          currentRoomCategory={currentRoomCategory}
          inspectedEvent={inspectedPublicEvent}
          onChangeNights={setPickedNights}
          onCloseInspectedEvent={() => setInspectedPublicEvent(null)}
          pickedDate={pickedDate}
          pickedNights={pickedNights}
          selectedRoomSlug={
            currentRoomCategory?.defaultBookingSlug ??
            (selectedRoomSlug === "all" ? "bungalow-1" : selectedRoomSlug)
          }
        />
      )}

      <EventCalendar
        disableDragAndDrop={effectiveReadOnly}
        events={filteredEvents}
        initialView="month"
        newEventLabel="Nouvelle réservation"
        onEmptyDateClick={(date) => {
          setPickedDate(date);
          setInspectedPublicEvent(null);
        }}
        onEventAdd={handleAdd}
        onEventClickCustom={
          onEventClickCustom ??
          (mode === "public"
            ? (event) => setInspectedPublicEvent(event)
            : undefined)
        }
        onEventDelete={handleDelete}
        onEventUpdate={handleUpdate}
        readOnly={effectiveReadOnly}
      />
    </div>
  );
}
