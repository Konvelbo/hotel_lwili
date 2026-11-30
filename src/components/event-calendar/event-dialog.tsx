"use client";

import { RiCalendarLine, RiDeleteBinLine } from "@remixicon/react";
import { format, isBefore } from "date-fns";
import { fr } from "date-fns/locale";
import { useCallback, useEffect, useMemo, useState } from "react";

import type {
  CalendarEvent,
  EventColor,
} from "@/components/event-calendar";
import {
  DefaultEndHour,
  DefaultStartHour,
  EndHour,
  StartHour,
} from "@/components/event-calendar/constants";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface EventDialogProps {
  event: CalendarEvent | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (event: CalendarEvent) => void;
  onDelete: (eventId: string) => void;
}

export function EventDialog({
  event,
  isOpen,
  onClose,
  onSave,
  onDelete,
}: EventDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState<Date>(new Date());
  const [endDate, setEndDate] = useState<Date>(new Date());
  const [startTime, setStartTime] = useState(`${DefaultStartHour}:00`);
  const [endTime, setEndTime] = useState(`${DefaultEndHour}:00`);
  const [allDay, setAllDay] = useState(true);
  const [location, setLocation] = useState("");
  const [color, setColor] = useState<EventColor>("emerald");
  const [error, setError] = useState<string | null>(null);
  const [startDateOpen, setStartDateOpen] = useState(false);
  const [endDateOpen, setEndDateOpen] = useState(false);

  const resetForm = useCallback(() => {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    setTitle("");
    setDescription("");
    setStartDate(today);
    setEndDate(tomorrow);
    setStartTime("14:00");
    setEndTime("12:00");
    setAllDay(true);
    setLocation("");
    setColor("emerald");
    setError(null);
  }, []);

  const formatTimeForInput = useCallback((date: Date) => {
    const hours = date.getHours().toString().padStart(2, "0");
    const minutes = Math.floor(date.getMinutes() / 15) * 15;
    return `${hours}:${minutes.toString().padStart(2, "0")}`;
  }, []);

  useEffect(() => {
    if (event) {
      setTitle(event.title || "");
      setDescription(event.description || "");

      const start = new Date(event.start);
      const end = new Date(event.end);

      setStartDate(start);
      setEndDate(end);
      setStartTime(formatTimeForInput(start));
      setEndTime(formatTimeForInput(end));
      setAllDay(event.allDay ?? true);
      setLocation(event.location || "");
      setColor((event.color as EventColor) || "emerald");
      setError(null);
    } else {
      resetForm();
    }
  }, [event, formatTimeForInput, resetForm]);

  const timeOptions = useMemo(() => {
    const options: Array<{ label: string; value: string }> = [];
    for (let hour = StartHour; hour <= EndHour; hour++) {
      for (let minute = 0; minute < 60; minute += 15) {
        const formattedHour = hour.toString().padStart(2, "0");
        const formattedMinute = minute.toString().padStart(2, "0");
        const value = `${formattedHour}:${formattedMinute}`;
        options.push({ label: `${formattedHour}h${formattedMinute}`, value });
      }
    }
    return options;
  }, []);

  const handleSave = () => {
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (!allDay) {
      const [startHours = 0, startMinutes = 0] = startTime
        .split(":")
        .map(Number);
      const [endHours = 0, endMinutes = 0] = endTime.split(":").map(Number);

      if (
        startHours < StartHour ||
        startHours > EndHour ||
        endHours < StartHour ||
        endHours > EndHour
      ) {
        setError(
          `L'horaire doit être compris entre ${StartHour}h00 et ${EndHour}h00.`,
        );
        return;
      }

      start.setHours(startHours, startMinutes, 0);
      end.setHours(endHours, endMinutes, 0);
    } else {
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
    }

    if (isBefore(end, start)) {
      setError("La date de départ ne peut pas précéder la date d'arrivée.");
      return;
    }

    const eventTitle = title.trim() ? title.trim() : "Séjour sans titre";

    onSave({
      allDay,
      color,
      description,
      end,
      id: event?.id || "",
      location,
      start,
      title: eventTitle,
    });
  };

  const handleDelete = () => {
    if (event?.id) {
      onDelete(event.id);
    }
  };

  const colorOptions: Array<{
    value: EventColor;
    label: string;
    bgClass: string;
    borderClass: string;
  }> = [
    {
      bgClass: "bg-emerald-500 data-[state=checked]:bg-emerald-500",
      borderClass: "border-emerald-500 data-[state=checked]:border-emerald-500",
      label: "Confirmée",
      value: "emerald",
    },
    {
      bgClass: "bg-amber-400 data-[state=checked]:bg-amber-400",
      borderClass: "border-amber-400 data-[state=checked]:border-amber-400",
      label: "En attente",
      value: "amber",
    },
    {
      bgClass: "bg-sky-500 data-[state=checked]:bg-sky-500",
      borderClass: "border-sky-500 data-[state=checked]:border-sky-500",
      label: "Arrivé",
      value: "sky",
    },
    {
      bgClass: "bg-orange-400 data-[state=checked]:bg-orange-400",
      borderClass: "border-orange-400 data-[state=checked]:border-orange-400",
      label: "Terminée",
      value: "orange",
    },
    {
      bgClass: "bg-violet-500 data-[state=checked]:bg-violet-500",
      borderClass: "border-violet-500 data-[state=checked]:border-violet-500",
      label: "Bloquée / Maintenance",
      value: "violet",
    },
    {
      bgClass: "bg-rose-500 data-[state=checked]:bg-rose-500",
      borderClass: "border-rose-500 data-[state=checked]:border-rose-500",
      label: "Annulée",
      value: "rose",
    },
  ];

  return (
    <Dialog onOpenChange={(open) => !open && onClose()} open={isOpen}>
      <DialogContent className="rounded-none border-stone-200 bg-white font-sans sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl font-medium text-[#181513]">
            {event?.id ? "Modifier l'entrée" : "Nouvelle réservation / blocage"}
          </DialogTitle>
          <DialogDescription className="text-xs text-stone-500">
            Fuseau horaire de référence : Africa/Ouagadougou (UTC).
          </DialogDescription>
        </DialogHeader>
        {error && (
          <div className="rounded-none border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-800">
            {error}
          </div>
        )}
        <div className="grid gap-4 py-3">
          <div className="*:not-first:mt-1.5">
            <Label htmlFor="title">Client ou motif</Label>
            <Input
              id="title"
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex. M. Traoré — Bungalow B01"
              value={title}
            />
          </div>

          <div className="*:not-first:mt-1.5">
            <Label htmlFor="location">Chambre / Hébergement</Label>
            <Input
              id="location"
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ex. Bungalow B01 — Jardin"
              value={location}
            />
          </div>

          <div className="flex gap-3">
            <div className="flex-1 *:not-first:mt-1.5">
              <Label htmlFor="start-date">Date d'arrivée</Label>
              <Popover onOpenChange={setStartDateOpen} open={startDateOpen}>
                <PopoverTrigger asChild>
                  <Button
                    className={cn(
                      "group h-9 w-full justify-between rounded-none border-stone-300 bg-white px-3 text-xs font-normal normal-case tracking-normal text-[#181513] hover:bg-stone-50 hover:text-[#181513]",
                      !startDate && "text-stone-400",
                    )}
                    id="start-date"
                    variant="outline"
                  >
                    <span className="truncate tabular-nums">
                      {startDate
                        ? format(startDate, "d MMM yyyy", { locale: fr })
                        : "Choisir une date"}
                    </span>
                    <RiCalendarLine
                      aria-hidden="true"
                      className="shrink-0 text-stone-400"
                      size={16}
                    />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-auto rounded-none p-2">
                  <Calendar
                    defaultMonth={startDate}
                    locale={fr}
                    mode="single"
                    onSelect={(date) => {
                      if (date) {
                        setStartDate(date);
                        if (isBefore(endDate, date)) {
                          setEndDate(date);
                        }
                        setError(null);
                        setStartDateOpen(false);
                      }
                    }}
                    selected={startDate}
                  />
                </PopoverContent>
              </Popover>
            </div>

            {!allDay && (
              <div className="min-w-28 *:not-first:mt-1.5">
                <Label htmlFor="start-time">Heure</Label>
                <Select onValueChange={setStartTime} value={startTime}>
                  <SelectTrigger id="start-time">
                    <SelectValue placeholder="Heure" />
                  </SelectTrigger>
                  <SelectContent>
                    {timeOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <div className="flex gap-3">
            <div className="flex-1 *:not-first:mt-1.5">
              <Label htmlFor="end-date">Date de départ</Label>
              <Popover onOpenChange={setEndDateOpen} open={endDateOpen}>
                <PopoverTrigger asChild>
                  <Button
                    className={cn(
                      "group h-9 w-full justify-between rounded-none border-stone-300 bg-white px-3 text-xs font-normal normal-case tracking-normal text-[#181513] hover:bg-stone-50 hover:text-[#181513]",
                      !endDate && "text-stone-400",
                    )}
                    id="end-date"
                    variant="outline"
                  >
                    <span className="truncate tabular-nums">
                      {endDate
                        ? format(endDate, "d MMM yyyy", { locale: fr })
                        : "Choisir une date"}
                    </span>
                    <RiCalendarLine
                      aria-hidden="true"
                      className="shrink-0 text-stone-400"
                      size={16}
                    />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-auto rounded-none p-2">
                  <Calendar
                    defaultMonth={endDate}
                    disabled={{ before: startDate }}
                    locale={fr}
                    mode="single"
                    onSelect={(date) => {
                      if (date) {
                        setEndDate(date);
                        setError(null);
                        setEndDateOpen(false);
                      }
                    }}
                    selected={endDate}
                  />
                </PopoverContent>
              </Popover>
            </div>

            {!allDay && (
              <div className="min-w-28 *:not-first:mt-1.5">
                <Label htmlFor="end-time">Heure</Label>
                <Select onValueChange={setEndTime} value={endTime}>
                  <SelectTrigger id="end-time">
                    <SelectValue placeholder="Heure" />
                  </SelectTrigger>
                  <SelectContent>
                    {timeOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Checkbox
              checked={allDay}
              id="all-day"
              onCheckedChange={(checked) => setAllDay(checked === true)}
            />
            <Label htmlFor="all-day">Séjour nuitées (journée entière)</Label>
          </div>

          <div className="*:not-first:mt-1.5">
            <Label htmlFor="description">Notes internes / Détails</Label>
            <Textarea
              id="description"
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Téléphone WhatsApp, demandes spéciales, mode de paiement..."
              rows={2}
              value={description}
            />
          </div>

          <fieldset className="space-y-2.5">
            <legend className="text-xs font-medium uppercase tracking-[0.1em] text-stone-600">
              Statut hôtelier
            </legend>
            <RadioGroup
              className="flex flex-wrap gap-2"
              defaultValue={colorOptions[0]?.value}
              onValueChange={(value: EventColor) => setColor(value)}
              value={color}
            >
              {colorOptions.map((colorOption) => (
                <label
                  className="flex cursor-pointer items-center gap-1.5 border border-stone-200 px-2 py-1 text-xs text-stone-700"
                  htmlFor={`color-${colorOption.value}`}
                  key={colorOption.value}
                >
                  <RadioGroupItem
                    aria-label={colorOption.label}
                    className={cn(
                      "size-4 rounded-none shadow-none",
                      colorOption.bgClass,
                      colorOption.borderClass,
                    )}
                    id={`color-${colorOption.value}`}
                    value={colorOption.value}
                  />
                  <span>{colorOption.label}</span>
                </label>
              ))}
            </RadioGroup>
          </fieldset>
        </div>

        <DialogFooter className="flex-row sm:justify-between">
          {event?.id && (
            <Button
              aria-label="Supprimer cette entrée"
              className="h-10 w-10 rounded-none"
              onClick={handleDelete}
              size="icon"
              variant="outline"
            >
              <RiDeleteBinLine aria-hidden="true" size={16} />
            </Button>
          )}
          <div className="flex flex-1 justify-end gap-2">
            <Button
              className="h-10 rounded-none px-4"
              onClick={onClose}
              variant="outline"
            >
              Annuler
            </Button>
            <Button
              className="h-10 rounded-none px-5"
              onClick={handleSave}
              variant="terracotta"
            >
              Enregistrer
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
