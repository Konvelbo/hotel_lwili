/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as adminBookings from "../adminBookings.js";
import type * as adminNotifications from "../adminNotifications.js";
import type * as bookings from "../bookings.js";
import type * as crons from "../crons.js";
import type * as events from "../events.js";
import type * as guestPortal from "../guestPortal.js";
import type * as guests from "../guests.js";
import type * as invoices from "../invoices.js";
import type * as lib_adminNotificationFormatter from "../lib/adminNotificationFormatter.js";
import type * as lib_audit from "../lib/audit.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_booking_availability from "../lib/booking/availability.js";
import type * as lib_booking_bookingCode from "../lib/booking/bookingCode.js";
import type * as lib_booking_dates from "../lib/booking/dates.js";
import type * as lib_booking_noShowPolicy from "../lib/booking/noShowPolicy.js";
import type * as lib_booking_pricing from "../lib/booking/pricing.js";
import type * as lib_booking_statusMachine from "../lib/booking/statusMachine.js";
import type * as lib_invoice_buildDgiInvoicePdf from "../lib/invoice/buildDgiInvoicePdf.js";
import type * as lib_invoice_fiscalConfig from "../lib/invoice/fiscalConfig.js";
import type * as lib_invoice_numberToWordsFr from "../lib/invoice/numberToWordsFr.js";
import type * as lib_occupancy from "../lib/occupancy.js";
import type * as lib_rateLimit from "../lib/rateLimit.js";
import type * as messages from "../messages.js";
import type * as notifications from "../notifications.js";
import type * as payments from "../payments.js";
import type * as planning from "../planning.js";
import type * as publicCatalog from "../publicCatalog.js";
import type * as rates from "../rates.js";
import type * as rooms from "../rooms.js";
import type * as seed from "../seed.js";
import type * as seedData from "../seedData.js";
import type * as settings from "../settings.js";
import type * as team from "../team.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  adminBookings: typeof adminBookings;
  adminNotifications: typeof adminNotifications;
  bookings: typeof bookings;
  crons: typeof crons;
  events: typeof events;
  guestPortal: typeof guestPortal;
  guests: typeof guests;
  invoices: typeof invoices;
  "lib/adminNotificationFormatter": typeof lib_adminNotificationFormatter;
  "lib/audit": typeof lib_audit;
  "lib/auth": typeof lib_auth;
  "lib/booking/availability": typeof lib_booking_availability;
  "lib/booking/bookingCode": typeof lib_booking_bookingCode;
  "lib/booking/dates": typeof lib_booking_dates;
  "lib/booking/noShowPolicy": typeof lib_booking_noShowPolicy;
  "lib/booking/pricing": typeof lib_booking_pricing;
  "lib/booking/statusMachine": typeof lib_booking_statusMachine;
  "lib/invoice/buildDgiInvoicePdf": typeof lib_invoice_buildDgiInvoicePdf;
  "lib/invoice/fiscalConfig": typeof lib_invoice_fiscalConfig;
  "lib/invoice/numberToWordsFr": typeof lib_invoice_numberToWordsFr;
  "lib/occupancy": typeof lib_occupancy;
  "lib/rateLimit": typeof lib_rateLimit;
  messages: typeof messages;
  notifications: typeof notifications;
  payments: typeof payments;
  planning: typeof planning;
  publicCatalog: typeof publicCatalog;
  rates: typeof rates;
  rooms: typeof rooms;
  seed: typeof seed;
  seedData: typeof seedData;
  settings: typeof settings;
  team: typeof team;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
