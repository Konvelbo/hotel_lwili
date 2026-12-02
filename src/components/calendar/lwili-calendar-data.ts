import { addDays, startOfDay } from "date-fns";
import type { CalendarEvent } from "@/components/event-calendar";
import { addDaysIso } from "@/lib/booking/dates";

export interface HotelRoomCategoryOption {
  slug: string;
  label: string;
  shortLabel: string;
  priceXof: number;
  unitsCount: number;
  /** Slugs réels couverts par ce filtre (permet de filtrer à la fois par famille et par chambre 1:1). */
  memberSlugs?: string[];
  /** Slug réel utilisé pour pré-remplir `/reservation` au clic sur « Réserver ces dates ». */
  defaultBookingSlug?: string;
}

/**
 * Parse une date ISO `YYYY-MM-DD` à minuit dans le fuseau local du navigateur,
 * évitant tout décalage d'un jour dans `EventCalendar` (`date-fns`).
 */
export function parseIsoDateLocal(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return new Date(iso);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

/**
 * Convertit un intervalle hôtelier semi-ouvert `[checkIn, checkOut)` (ex. 02 déc. → 09 déc.,
 * départ matin du 09) en bornes locales inclusives de nuits occupées (02 déc. 00:00 → 08 déc. 23:59)
 * afin d'afficher exactement les nuits occupées sans chevauchement visuel le matin du départ.
 */
export function buildCalendarStayDates(
  startIso: string,
  endIso: string,
): { start: Date; end: Date } {
  const start = parseIsoDateLocal(startIso);
  let lastOccupiedIso = startIso;
  if (endIso > startIso) {
    const prevDay = addDaysIso(endIso, -1);
    lastOccupiedIso = prevDay >= startIso ? prevDay : startIso;
  }
  const end = parseIsoDateLocal(lastOccupiedIso);
  end.setHours(23, 59, 0, 0);
  return { start, end };
}

export interface RoomCategorySourceItem {
  slug: string;
  nameFr: string;
  category?: string;
  priceXof: number;
  unitsCount?: number;
}

function resolveCategoryFamily(item: RoomCategorySourceItem): {
  key: string;
  label: string;
  shortLabel: string;
} {
  const slug = item.slug.toLowerCase();
  const cat = (item.category ?? "").toLowerCase();
  const name = item.nameFr.toLowerCase();

  if (slug.includes("bungalow") || cat.includes("bungalow") || name.includes("bungalow")) {
    return {
      key: "family:bungalows",
      label: "Bungalows en terre cuite",
      shortLabel: "Bungalows",
    };
  }
  if (slug.includes("suite") || cat.includes("suite") || name.includes("suite")) {
    return {
      key: "family:suites",
      label: "Suites Prestige",
      shortLabel: "Suites",
    };
  }
  if (slug.includes("twin") || name.includes("twin")) {
    return {
      key: "family:twin",
      label: "Chambres Double Twin",
      shortLabel: "Double Twin",
    };
  }
  return {
    key: "family:chambres",
    label: "Chambres Patrimoine",
    shortLabel: "Chambres",
  };
}

/**
 * Construit les filtres dynamiques du calendrier à partir des vraies chambres Convex
 * (gère à la fois les familles et les slugs individuels `bungalow-1`, `suite-1`, etc.).
 */
export function buildCalendarCategoriesFromRooms(
  items: RoomCategorySourceItem[],
): HotelRoomCategoryOption[] {
  if (items.length === 0) return LWILI_ROOM_CATEGORIES;

  const grouped = new Map<
    string,
    {
      label: string;
      shortLabel: string;
      minPrice: number;
      unitsCount: number;
      memberSlugs: string[];
      firstSlug: string;
    }
  >();

  let totalUnits = 0;
  let globalMinPrice = Infinity;

  for (const item of items) {
    const units = Math.max(1, item.unitsCount ?? 1);
    totalUnits += units;
    if (item.priceXof > 0 && item.priceXof < globalMinPrice) {
      globalMinPrice = item.priceXof;
    }

    const fam = resolveCategoryFamily(item);
    const existing = grouped.get(fam.key);
    if (!existing) {
      grouped.set(fam.key, {
        label: fam.label,
        shortLabel: fam.shortLabel,
        minPrice: item.priceXof > 0 ? item.priceXof : 35000,
        unitsCount: units,
        memberSlugs: [item.slug],
        firstSlug: item.slug,
      });
    } else {
      existing.unitsCount += units;
      if (item.priceXof > 0 && item.priceXof < existing.minPrice) {
        existing.minPrice = item.priceXof;
      }
      if (!existing.memberSlugs.includes(item.slug)) {
        existing.memberSlugs.push(item.slug);
      }
    }
  }

  const familyOrder = [
    "family:bungalows",
    "family:suites",
    "family:chambres",
    "family:twin",
  ];

  const categories: HotelRoomCategoryOption[] = [
    {
      slug: "all",
      label: "Tous les hébergements",
      shortLabel: "Tous",
      priceXof: Number.isFinite(globalMinPrice) ? globalMinPrice : 35000,
      unitsCount: totalUnits,
      memberSlugs: items.map((i) => i.slug),
      defaultBookingSlug: items[0]?.slug ?? "bungalow-1",
    },
  ];

  const orderedKeys = [
    ...familyOrder.filter((k) => grouped.has(k)),
    ...Array.from(grouped.keys()).filter((k) => !familyOrder.includes(k)),
  ];

  for (const key of orderedKeys) {
    const g = grouped.get(key)!;
    categories.push({
      slug: key,
      label: g.label,
      shortLabel: g.shortLabel,
      priceXof: g.minPrice,
      unitsCount: g.unitsCount,
      memberSlugs: g.memberSlugs,
      defaultBookingSlug: g.firstSlug,
    });
  }

  return categories;
}

export const LWILI_ROOM_CATEGORIES: HotelRoomCategoryOption[] = [
  {
    slug: "all",
    label: "Tous les hébergements",
    shortLabel: "Tous",
    priceXof: 35000,
    unitsCount: 10,
    defaultBookingSlug: "bungalow-1",
  },
  {
    slug: "family:bungalows",
    label: "Bungalows en terre cuite",
    shortLabel: "Bungalows",
    priceXof: 48000,
    unitsCount: 3,
    memberSlugs: ["bungalow-1", "bungalow-2", "bungalow-3", "bungalow-chaume"],
    defaultBookingSlug: "bungalow-1",
  },
  {
    slug: "family:suites",
    label: "Suites Prestige",
    shortLabel: "Suites",
    priceXof: 55000,
    unitsCount: 2,
    memberSlugs: ["suite-1", "suite-2", "suite-prestige"],
    defaultBookingSlug: "suite-1",
  },
  {
    slug: "family:chambres",
    label: "Chambres Patrimoine",
    shortLabel: "Chambres",
    priceXof: 40000,
    unitsCount: 3,
    memberSlugs: ["chambre-1", "chambre-2", "chambre-3", "chambre-danfani"],
    defaultBookingSlug: "chambre-1",
  },
  {
    slug: "family:twin",
    label: "Chambres Double Twin",
    shortLabel: "Double Twin",
    priceXof: 35000,
    unitsCount: 2,
    memberSlugs: ["chambre-twin-1", "chambre-twin-2", "chambre-twin"],
    defaultBookingSlug: "chambre-twin-1",
  },
];

/**
 * Jeu de séjours de démonstration (utilisé UNIQUEMENT en mode hors-ligne sans Convex).
 */
export function buildDefaultLwiliEvents(
  mode: "public" | "admin",
): CalendarEvent[] {
  const today = startOfDay(new Date());

  const rawStays: Array<{
    id: string;
    guestTitle: string;
    publicTitle: string;
    roomTypeSlug: string;
    roomNumber: string;
    location: string;
    startOffset: number;
    endOffset: number;
    color: CalendarEvent["color"];
    status: string;
    bookingCode?: string;
    descriptionAdmin: string;
    descriptionPublic: string;
  }> = [
    {
      id: "lwl-1",
      guestTitle: "M. & Mme Ouédraogo · LWL-4812",
      publicTitle: "Bungalow n°1 (B01) — Occupé",
      roomTypeSlug: "bungalow-1",
      roomNumber: "B01",
      location: "Bungalow n°1 · B01",
      startOffset: -1,
      endOffset: 2,
      color: "sky",
      status: "checked_in",
      bookingCode: "LWL-4812",
      descriptionAdmin:
        "Arrivé · Paiement à l'arrivée (144 000 FCFA) · WhatsApp +226 70 12 34 56",
      descriptionPublic: "Hébergement réservé — sélectionnez une autre date.",
    },
    {
      id: "lwl-2",
      guestTitle: "Délégation FESPACO · LWL-4819",
      publicTitle: "Suite n°1 (S01) — Occupé",
      roomTypeSlug: "suite-1",
      roomNumber: "S01",
      location: "Suite n°1 · S01",
      startOffset: 1,
      endOffset: 4,
      color: "emerald",
      status: "confirmed",
      bookingCode: "LWL-4819",
      descriptionAdmin: "Confirmée · Navette aéroport demandée · 2 adultes",
      descriptionPublic: "Hébergement réservé — sélectionnez une autre date.",
    },
  ];

  return rawStays.map((s) => ({
    id: s.id,
    title: mode === "admin" ? s.guestTitle : s.publicTitle,
    description: mode === "admin" ? s.descriptionAdmin : s.descriptionPublic,
    start: addDays(today, s.startOffset),
    end: addDays(today, s.endOffset),
    allDay: true,
    color: s.color,
    location: s.location,
    roomTypeSlug: s.roomTypeSlug,
    roomNumber: s.roomNumber,
    status: s.status,
    bookingCode: mode === "admin" ? s.bookingCode : undefined,
  }));
}
