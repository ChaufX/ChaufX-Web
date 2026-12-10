export type BookingTrackingProperties = {
  content_name: "booking_form";
  duration_hours?: number;
  service_province?: string;
  value?: number;
  currency?: "CAD";
};

type MetaBookingEvent = "BookingFormStarted" | "FareEstimated" | "BookingSubmitAttempted" | "Lead";

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
    fbq?: (
      action: "track" | "trackCustom",
      eventName: string,
      parameters?: Record<string, unknown>,
      options?: { eventID?: string }
    ) => void;
  }
}

const journeyStorageKey = "chx_booking_journey_id";

function readSession(key: string) {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSession(key: string, value = "1") {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Tracking remains available when browser storage is unavailable.
  }
}

function readLocal(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLocal(key: string) {
  try {
    window.localStorage.setItem(key, "1");
  } catch {
    // Meta's stable event ID still provides deduplication when storage is unavailable.
  }
}

function randomId() {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function bookingJourneyId() {
  const existing = readSession(journeyStorageKey);
  if (existing) return existing;
  const journeyId = randomId();
  writeSession(journeyStorageKey, journeyId);
  return journeyId;
}

/**
 * Sends one direct Meta Pixel event. This is the single browser source for
 * Meta conversion events: no GTM Meta tag may fire these events as well.
 * GTM tag 69 ("Meta - variable event") fires on every data-layer event and
 * would duplicate each event with a GTM-generated event ID that Meta cannot
 * dedupe against the ID used here, so that tag must stay paused (see PR).
 * The Meta Pixel base tag is loaded directly in app/layout.tsx so window.fbq
 * exists even when GTM is slow or blocked; without it these calls silently
 * no-op and the booking produces no events at all.
 */
export function trackMetaBookingEvent(
  eventName: MetaBookingEvent,
  properties: BookingTrackingProperties,
  eventId: string
) {
  if (typeof window === "undefined") return;
  if (typeof window.fbq !== "function") return;
  if (eventName === "Lead") {
    window.fbq("track", "Lead", properties, { eventID: eventId });
  } else {
    window.fbq("trackCustom", eventName, properties, { eventID: eventId });
  }
}

/** Sends the three pre-payment funnel events once for the current booking journey. */
export function trackBookingJourneyEvent(
  eventName: Exclude<MetaBookingEvent, "Lead">,
  properties: BookingTrackingProperties
) {
  if (typeof window === "undefined") return;
  const eventId = `chx-${bookingJourneyId()}-${eventName}`;
  const sentKey = `chx_meta_sent:${eventId}`;
  if (readSession(sentKey)) return;
  writeSession(sentKey);
  trackMetaBookingEvent(eventName, properties, eventId);
  const gaEventName = {
    BookingFormStarted: "guest_booking_form_started",
    FareEstimated: "guest_booking_fare_estimated",
    BookingSubmitAttempted: "guest_booking_submit_attempted"
  }[eventName];
  // GA4 signal only. The same event ID is attached so any server-side
  // forwarding can reuse it for Meta dedup instead of minting its own.
  trackDataLayerEvent(gaEventName, { ...properties, meta_event_id: eventId });
}

/**
 * Emits Lead once, when the API has confirmed the booking request
 * (server-confirmed submit). This restores the Nov 22 spec: Lead means the
 * server accepted the booking, not that payment cleared. Gating Lead on
 * payment made unpaid bookings invisible to the ads (Lead 0x) while the
 * duplicate paths still inflated paid ones (Lead 4x).
 * The event ID is the stable per-booking ID minted by the API
 * (`chx-lead-<bookingId>`); a future server-side CAPI send must reuse this
 * exact ID so Meta dedupes instead of double-counting. Payment confirmation
 * is tracked separately via the data layer only and must never fire Lead.
 */
export function trackSubmittedBookingLead(properties: BookingTrackingProperties, eventId: string) {
  if (typeof window === "undefined") return;
  const sentKey = `chx_meta_sent:${eventId}`;
  if (readLocal(sentKey)) return;
  writeLocal(sentKey);
  trackMetaBookingEvent("Lead", properties, eventId);
}

/** For existing GTM/GA4 events that are not Meta conversion events. */
export function trackDataLayerEvent(event: string, properties: Record<string, unknown> = {}) {
  if (typeof window !== "undefined") window.dataLayer?.push({ event, ...properties });
}
