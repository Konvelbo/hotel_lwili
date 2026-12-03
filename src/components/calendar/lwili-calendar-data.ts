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
 * Aucun événement factice en production : le calendrier reflète exclusivement
 * les séjours et blocages réels synchronisés depuis Convex.
 */
export function buildDefaultLwiliEvents(
  _mode: "public" | "admin",
): CalendarEvent[] {
  return [];
}
