"use client";

import { RiCalendarCheckLine } from "@remixicon/react";
import {
  addDays,
  addMonths,
  addWeeks,
  endOfWeek,
  format,
  isSameMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from "date-fns";
import { fr } from "date-fns/locale";
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PlusIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { showAdminNotificationToast } from "@/components/admin/AdminNotificationToast";

import {
  AgendaDaysToShow,
  AgendaView,
  CalendarDndProvider,
  type CalendarEvent,
  type CalendarView,
  DayView,
  EventDialog,
  EventGap,
  EventHeight,
  MonthView,
  WeekCellsHeight,
  WeekView,
} from "@/components/event-calendar";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const VIEW_LABELS_FR: Record<CalendarView, string> = {
  month: "Mois",
  week: "Semaine",
  day: "Jour",
  agenda: "Agenda",
};

export interface EventCalendarProps {
  events?: CalendarEvent[];
  onEventAdd?: (event: CalendarEvent) => void;
  onEventUpdate?: (event: CalendarEvent) => void;
  onEventDelete?: (eventId: string) => void;
  /** En mode lecture seule (page publique /calendrier), masque la création/suppression. */
  readOnly?: boolean;
  /** Désactive le glisser-déposer (ex. V1 ou vue publique). */
  disableDragAndDrop?: boolean;
  /** Action personnalisée au clic sur une date vide (ex. pré-remplir /reservation en mode public). */
  onEmptyDateClick?: (date: Date) => void;
  /** Action personnalisée au clic sur un événement (si fourni, remplace la modale par défaut). */
  onEventClickCustom?: (event: CalendarEvent) => void;
  newEventLabel?: string;
  className?: string;
  initialView?: CalendarView;
}

export function EventCalendar({
  events = [],
  onEventAdd,
  onEventUpdate,
  onEventDelete,
  readOnly = false,
  disableDragAndDrop = false,
  onEmptyDateClick,
  onEventClickCustom,
  newEventLabel = "Nouvelle réservation",
  className,
  initialView = "month",
}: EventCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<CalendarView>(initialView);
  const [isEventDialogOpen, setIsEventDialogOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(
    null,
  );

  const dndDisabled = readOnly || disableDragAndDrop;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        isEventDialogOpen ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target instanceof HTMLElement && e.target.isContentEditable)
      ) {
        return;
      }

      switch (e.key.toLowerCase()) {
        case "m":
          setView("month");
          break;
        case "s":
        case "w":
          setView("week");
          break;
        case "j":
        case "d":
          setView("day");
          break;
        case "a":
          setView("agenda");
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isEventDialogOpen]);

  const handlePrevious = () => {
    if (view === "month") {
      setCurrentDate(subMonths(currentDate, 1));
    } else if (view === "week") {
      setCurrentDate(subWeeks(currentDate, 1));
    } else if (view === "day") {
      setCurrentDate(addDays(currentDate, -1));
    } else if (view === "agenda") {
      setCurrentDate(addDays(currentDate, -AgendaDaysToShow));
    }
  };

  const handleNext = () => {
    if (view === "month") {
      setCurrentDate(addMonths(currentDate, 1));
    } else if (view === "week") {
      setCurrentDate(addWeeks(currentDate, 1));
    } else if (view === "day") {
      setCurrentDate(addDays(currentDate, 1));
    } else if (view === "agenda") {
      setCurrentDate(addDays(currentDate, AgendaDaysToShow));
    }
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  const handleEventSelect = (event: CalendarEvent) => {
    if (onEventClickCustom) {
      onEventClickCustom(event);
      return;
    }
    if (readOnly) return;
    setSelectedEvent(event);
    setIsEventDialogOpen(true);
  };

  const handleEventCreate = (startTime: Date) => {
    if (readOnly) {
      onEmptyDateClick?.(startTime);
      return;
    }

    const minutes = startTime.getMinutes();
    const remainder = minutes % 15;
    if (remainder !== 0) {
      if (remainder < 7.5) {
        startTime.setMinutes(minutes - remainder);
      } else {
        startTime.setMinutes(minutes + (15 - remainder));
      }
      startTime.setSeconds(0);
      startTime.setMilliseconds(0);
    }

    const newEvent: CalendarEvent = {
      allDay: true,
      color: "emerald",
      end: addDays(startTime, 1),
      id: "",
      start: startTime,
      title: "",
    };
    setSelectedEvent(newEvent);
    setIsEventDialogOpen(true);
  };

  const handleEventSave = (event: CalendarEvent) => {
    if (readOnly) return;

    if (event.id) {
      onEventUpdate?.(event);
      showAdminNotificationToast({
        title: `Séjour « ${event.title} » mis à jour`,
        description: format(new Date(event.start), "d MMM yyyy", { locale: fr }),
      });
    } else {
      onEventAdd?.({
        ...event,
        id: Math.random().toString(36).substring(2, 11),
      });
      showAdminNotificationToast({
        title: `Séjour « ${event.title} » ajouté`,
        description: format(new Date(event.start), "d MMM yyyy", { locale: fr }),
      });
    }
    setIsEventDialogOpen(false);
    setSelectedEvent(null);
  };

  const handleEventDelete = (eventId: string) => {
    if (readOnly) return;

    const deletedEvent = events.find((e) => e.id === eventId);
    onEventDelete?.(eventId);
    setIsEventDialogOpen(false);
    setSelectedEvent(null);

    if (deletedEvent) {
      showAdminNotificationToast({
        title: `Séjour « ${deletedEvent.title} » supprimé`,
        description: format(new Date(deletedEvent.start), "d MMM yyyy", {
          locale: fr,
        }),
      });
    }
  };

  const handleEventUpdate = (updatedEvent: CalendarEvent) => {
    if (dndDisabled) return;
    onEventUpdate?.(updatedEvent);

    showAdminNotificationToast({
      title: `Séjour « ${updatedEvent.title} » déplacé`,
      description: format(new Date(updatedEvent.start), "d MMM yyyy", {
        locale: fr,
      }),
    });
  };

  const viewTitle = useMemo(() => {
    if (view === "month") {
      return format(currentDate, "MMMM yyyy", { locale: fr });
    }
    if (view === "week") {
      const start = startOfWeek(currentDate, { weekStartsOn: 1 });
      const end = endOfWeek(currentDate, { weekStartsOn: 1 });
      if (isSameMonth(start, end)) {
        return format(start, "MMMM yyyy", { locale: fr });
      }
      return `${format(start, "MMM", { locale: fr })} - ${format(end, "MMM yyyy", { locale: fr })}`;
    }
    if (view === "day") {
      return (
        <>
          <span aria-hidden="true" className="min-[480px]:hidden">
            {format(currentDate, "d MMM yyyy", { locale: fr })}
          </span>
          <span
            aria-hidden="true"
            className="max-[479px]:hidden min-md:hidden"
          >
            {format(currentDate, "d MMMM yyyy", { locale: fr })}
          </span>
          <span className="max-md:hidden">
            {format(currentDate, "EEEE d MMMM yyyy", { locale: fr })}
          </span>
        </>
      );
    }
    if (view === "agenda") {
      const start = currentDate;
      const end = addDays(currentDate, AgendaDaysToShow - 1);

      if (isSameMonth(start, end)) {
        return format(start, "MMMM yyyy", { locale: fr });
      }
      return `${format(start, "MMM", { locale: fr })} - ${format(end, "MMM yyyy", { locale: fr })}`;
    }
    return format(currentDate, "MMMM yyyy", { locale: fr });
  }, [currentDate, view]);

  return (
    <div
      className="flex flex-col rounded-none border border-stone-200/90 bg-white font-sans has-data-[slot=month-view]:flex-1"
      style={
        {
          "--event-gap": `${EventGap}px`,
          "--event-height": `${EventHeight}px`,
          "--week-cells-height": `${WeekCellsHeight}px`,
        } as React.CSSProperties
      }
    >
      <CalendarDndProvider onEventUpdate={handleEventUpdate}>
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-[#FBF9F6] p-3 sm:p-4",
            className,
          )}
        >
          <div className="flex items-center gap-1.5 sm:gap-3">
            <Button
              className="h-9 rounded-none px-3 text-[11px] max-[479px]:aspect-square max-[479px]:p-0!"
              onClick={handleToday}
              variant="outline"
            >
              <RiCalendarCheckLine
                aria-hidden="true"
                className="min-[480px]:hidden"
                size={16}
              />
              <span className="max-[479px]:sr-only">Aujourd'hui</span>
            </Button>
            <div className="flex items-center gap-0.5">
              <Button
                aria-label="Période précédente"
                className="h-9 w-9 rounded-none border border-stone-200 bg-white text-[#181513] hover:bg-stone-100"
                onClick={handlePrevious}
                size="icon"
                variant="ghost"
              >
                <ChevronLeftIcon aria-hidden="true" size={16} />
              </Button>
              <Button
                aria-label="Période suivante"
                className="h-9 w-9 rounded-none border border-stone-200 bg-white text-[#181513] hover:bg-stone-100"
                onClick={handleNext}
                size="icon"
                variant="ghost"
              >
                <ChevronRightIcon aria-hidden="true" size={16} />
              </Button>
            </div>
            <h2 className="ml-1 font-serif text-base font-medium capitalize text-[#181513] tabular-nums sm:text-xl md:text-2xl">
              {viewTitle}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  className="h-9 gap-1.5 rounded-none border-stone-300 bg-white px-3.5 text-[11px] text-[#181513] hover:bg-[#181513] hover:text-white"
                  variant="outline"
                >
                  <span>
                    <span aria-hidden="true" className="min-[480px]:hidden">
                      {VIEW_LABELS_FR[view].charAt(0)}
                    </span>
                    <span className="max-[479px]:sr-only">
                      {VIEW_LABELS_FR[view]}
                    </span>
                  </span>
                  <ChevronDownIcon
                    aria-hidden="true"
                    className="-me-1 opacity-70"
                    size={15}
                  />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="min-w-36 rounded-none border-stone-200 bg-white"
              >
                <DropdownMenuItem onClick={() => setView("month")}>
                  Mois <DropdownMenuShortcut>M</DropdownMenuShortcut>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setView("week")}>
                  Semaine <DropdownMenuShortcut>S</DropdownMenuShortcut>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setView("day")}>
                  Jour <DropdownMenuShortcut>J</DropdownMenuShortcut>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setView("agenda")}>
                  Agenda <DropdownMenuShortcut>A</DropdownMenuShortcut>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {!readOnly && (
              <Button
                className="h-9 rounded-none px-4 text-[11px] max-[479px]:aspect-square max-[479px]:p-0!"
                onClick={() => {
                  setSelectedEvent(null);
                  setIsEventDialogOpen(true);
                }}
                size="sm"
                variant="terracotta"
              >
                <PlusIcon
                  aria-hidden="true"
                  className="sm:-ms-1 sm:mr-1.5"
                  size={15}
                />
                <span className="max-sm:sr-only">{newEventLabel}</span>
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-1 flex-col bg-white">
          {view === "month" && (
            <MonthView
              currentDate={currentDate}
              disableDragAndDrop={dndDisabled}
              events={events}
              onEventCreate={handleEventCreate}
              onEventSelect={handleEventSelect}
            />
          )}
          {view === "week" && (
            <WeekView
              currentDate={currentDate}
              disableDragAndDrop={dndDisabled}
              events={events}
              onEventCreate={handleEventCreate}
              onEventSelect={handleEventSelect}
            />
          )}
          {view === "day" && (
            <DayView
              currentDate={currentDate}
              disableDragAndDrop={dndDisabled}
              events={events}
              onEventCreate={handleEventCreate}
              onEventSelect={handleEventSelect}
            />
          )}
          {view === "agenda" && (
            <AgendaView
              currentDate={currentDate}
              events={events}
              onEventSelect={handleEventSelect}
            />
          )}
        </div>

        {!readOnly && (
          <EventDialog
            event={selectedEvent}
            isOpen={isEventDialogOpen}
            onClose={() => {
              setIsEventDialogOpen(false);
              setSelectedEvent(null);
            }}
            onDelete={handleEventDelete}
            onSave={handleEventSave}
          />
        )}
      </CalendarDndProvider>
    </div>
  );
}
