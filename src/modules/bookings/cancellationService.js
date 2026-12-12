import { requireSupabase } from "../../lib/supabase";

export async function requestBookingReschedule(bookingId, requestedDate, requestedTime, reason) {
  const { data, error } = await requireSupabase().rpc("request_booking_reschedule", {
    p_booking_id: bookingId,
    p_requested_date: requestedDate,
    p_requested_time: requestedTime || null,
    p_reason: reason,
  });
  if (error) throw error;
  return data;
}

export async function requestBookingCancellation(bookingId, reason) {
  const { data, error } = await requireSupabase().rpc("request_booking_cancellation", {
    p_booking_id: bookingId,
    p_reason: reason,
  });
  if (error) throw error;
  return data;
}
