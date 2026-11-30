import { addDays, startOfDay } from "date-fns";
import type { CalendarEvent } from "@/components/event-calendar";

export interface HotelRoomCategoryOption {
  slug: string;
  label: string;
  shortLabel: string;
  priceXof: number;
  unitsCount: number;
}

export const LWILI_ROOM_CATEGORIES: HotelRoomCategoryOption[] = [
  {
    slug: "all",
    label: "Tous les hébergements",
    shortLabel: "Tous",
    priceXof: 35000,
    unitsCount: 10,
  },
  {
    slug: "bungalow-chaume",
    label: "Bungalow Rond Toit de Chaume",
    shortLabel: "Bungalows",
    priceXof: 48000,
    unitsCount: 3,
  },
  {
    slug: "suite-prestige",
    label: "Suite Prestige Traditionnelle",
    shortLabel: "Suites Prestige",
    priceXof: 55000,
    unitsCount: 2,
  },
  {
    slug: "chambre-danfani",
    label: "Chambre Charme Faso Dan Fani",
    shortLabel: "Faso Dan Fani",
    priceXof: 40000,
    unitsCount: 3,
  },
  {
    slug: "chambre-twin",
    label: "Chambre Double Twin Confort",
    shortLabel: "Double Twin",
    priceXof: 35000,
    unitsCount: 2,
  },
];

/**
 * Jeu de séjours réalistes Résidence Hôtel Lwili (fallback local avant connexion Convex).
 * En mode "public", aucune donnée personnelle client n'est exposée.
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
      publicTitle: "Bungalow B01 — Occupé",
      roomTypeSlug: "bungalow-chaume",
      roomNumber: "B01",
      location: "Bungalow Rond Toit de Chaume · B01",
      startOffset: -1,
      endOffset: 2,
      color: "sky",
      status: "checked_in",
      bookingCode: "LWL-4812",
      descriptionAdmin:
        "Arrivé · Paiement à l'arrivée (144 000 FCFA) · WhatsApp +226 70 12 34 56",
      descriptionPublic:
        "Pavillon occupé — 2 autres bungalows disponibles sur ces dates.",
    },
    {
      id: "lwl-2",
      guestTitle: "Délégation FESPACO · LWL-4819",
      publicTitle: "Suite S01 — Confirmé",
      roomTypeSlug: "suite-prestige",
      roomNumber: "S01",
      location: "Suite Prestige Traditionnelle · S01",
      startOffset: 1,
      endOffset: 4,
      color: "emerald",
      status: "confirmed",
      bookingCode: "LWL-4819",
      descriptionAdmin: "Confirmée · Navette aéroport demandée · 2 adultes",
      descriptionPublic:
        "Suite réservée — Suite S02 reste disponible sur cette période.",
    },
    {
      id: "lwl-3",
      guestTitle: "A. Diallo (Option) · LWL-4824",
      publicTitle: "Chambre C01 — Option en cours",
      roomTypeSlug: "chambre-danfani",
      roomNumber: "C01",
      location: "Chambre Charme Faso Dan Fani · C01",
      startOffset: 3,
      endOffset: 5,
      color: "amber",
      status: "pending",
      bookingCode: "LWL-4824",
      descriptionAdmin: "En attente de confirmation réception · 80 000 FCFA",
      descriptionPublic: "Demande en cours de confirmation.",
    },
    {
      id: "lwl-4",
      guestTitle: "Entretien toiture chaume · B03",
      publicTitle: "Bungalow B03 — Entretien programmé",
      roomTypeSlug: "bungalow-chaume",
      roomNumber: "B03",
      location: "Bungalow Rond Toit de Chaume · B03",
      startOffset: 6,
      endOffset: 7,
      color: "violet",
      status: "manual_block",
      descriptionAdmin: "Blocage interne maintenance · Rénovation paillote",
      descriptionPublic: "Indisponible pour entretien saisonnier.",
    },
    {
      id: "lwl-5",
      guestTitle: "Booking.com Sync · T01",
      publicTitle: "Chambre Twin T01 — Occupé",
      roomTypeSlug: "chambre-twin",
      roomNumber: "T01",
      location: "Chambre Double Twin Confort · T01",
      startOffset: 8,
      endOffset: 11,
      color: "emerald",
      status: "confirmed",
      bookingCode: "BKG-9021",
      descriptionAdmin: "Source : Booking.com · 2 personnes · 3 nuits",
      descriptionPublic: "Chambre réservée — Chambre T02 disponible.",
    },
    {
      id: "lwl-6",
      guestTitle: "Dr. S. Kaboré · LWL-4831",
      publicTitle: "Suite S02 — Confirmé",
      roomTypeSlug: "suite-prestige",
      roomNumber: "S02",
      location: "Suite Prestige Traditionnelle · S02",
      startOffset: 12,
      endOffset: 15,
      color: "emerald",
      status: "confirmed",
      bookingCode: "LWL-4831",
      descriptionAdmin: "Confirmée · Séjour 3 nuits · Petit-déjeuner inclus",
      descriptionPublic: "Suite réservée sur cette période.",
    },
  ];

  return rawStays.map((stay) => ({
    id: stay.id,
    title: mode === "admin" ? stay.guestTitle : stay.publicTitle,
    description:
      mode === "admin" ? stay.descriptionAdmin : stay.descriptionPublic,
    start: addDays(today, stay.startOffset),
    end: addDays(today, stay.endOffset),
    allDay: true,
    color: stay.color,
    location: stay.location,
    roomTypeSlug: stay.roomTypeSlug,
    roomNumber: stay.roomNumber,
    status: stay.status,
    bookingCode: mode === "admin" ? stay.bookingCode : undefined,
  }));
}
