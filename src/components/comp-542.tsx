"use client";

/**
 * Point d'entrée léger du composant OriginUI `comp-542`, adapté à la Résidence Hôtel Lwili.
 * Les sous-composants sont découpés dans `@/components/calendar/` pour plus de clarté.
 */
export {
  HotelCalendar,
  type HotelCalendarProps,
} from "@/components/calendar/HotelCalendar";
export {
  LWILI_ROOM_CATEGORIES,
  buildDefaultLwiliEvents,
  type HotelRoomCategoryOption,
} from "@/components/calendar/lwili-calendar-data";

import { HotelCalendar } from "@/components/calendar/HotelCalendar";

export default function Component() {
  return <HotelCalendar mode="admin" />;
}
