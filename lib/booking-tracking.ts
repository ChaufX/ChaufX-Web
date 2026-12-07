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
 * Sends one direct Meta Pixel event. Meta conversion events do not share GTM
 * data-layer names, preventing a GTM Meta tag from duplicating delivery.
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
  trackDataLayerEvent(gaEventName, properties);
}

/** Emits Lead only after the API has confirmed authorization or payment. */
export function trackConfirmedBookingLead(properties: BookingTrackingProperties, eventId: string) {
  if (typeof window === "undefined") return;
  const sentKey = `chx_meta_sent:${eventId}`;
  if (readLocal(sentKey)) return;
  writeLocal(sentKey);
  trackMetaBookingEvent("Lead", properties, eventId);
  trackDataLayerEvent("guest_booking_payment_confirmed", properties);
}

/** For existing GTM/GA4 events that are not Meta conversion events. */
export function trackDataLayerEvent(event: string, properties: Record<string, unknown> = {}) {
  if (typeof window !== "undefined") window.dataLayer?.push({ event, ...properties });
}
