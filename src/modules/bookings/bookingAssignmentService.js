import { requireSupabase } from "../../lib/supabase";

export async function acceptBookingAssignment(bookingId, idempotencyKey) {
  const { data, error } = await requireSupabase().rpc("accept_booking_assignment", {
    p_booking_id: bookingId,
    p_idempotency_key: idempotencyKey || null,
  });
  if (error) throw error;
  return data;
}

export async function rejectBookingAssignment(bookingId, reason) {
  const { data, error } = await requireSupabase().rpc("reject_booking_assignment", {
    p_booking_id: bookingId,
    p_reason: reason || null,
  });
  if (error) throw error;
  return data;
}

export async function reassignBooking(bookingId, providerId, reason, idempotencyKey) {
  const { data, error } = await requireSupabase().rpc("reassign_booking", {
    p_booking_id: bookingId,
    p_provider_id: providerId,
    p_reason: reason,
    p_idempotency_key: idempotencyKey || null,
  });
  if (error) throw error;
  return data;
}

export async function runBookingMatching(bookingId) {
  const { data, error } = await requireSupabase().rpc("run_booking_matching", { p_booking_id: bookingId });
  if (error) throw error;
  return data || [];
}
