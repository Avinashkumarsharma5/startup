import { getCurrentUser } from "./supabaseAuth";
import { requireSupabase } from "./supabase";

export async function fetchReviewsForBookings(bookingIds) {
  if (!bookingIds.length) return [];
  const { data, error } = await requireSupabase()
    .from("reviews")
    .select("booking_id,rating,comment")
    .in("booking_id", bookingIds);
  if (error) throw error;
  return data || [];
}

export async function submitBookingReview({ bookingId, providerId, rating, comment }) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Please sign in to leave a review.");
  const score = Number(rating);
  if (!Number.isInteger(score) || score < 1 || score > 5) {
    throw new Error("Choose a rating from 1 to 5.");
  }
  const trimmedComment = String(comment || "").trim();
  if (trimmedComment.length > 2000) throw new Error("Review comments must be 2,000 characters or fewer.");

  const { data, error } = await requireSupabase()
    .from("reviews")
    .insert({
      booking_id: bookingId,
      customer_id: user.id,
      provider_id: providerId,
      rating: score,
      comment: trimmedComment || null,
    })
    .select("booking_id,rating,comment")
    .single();
  if (error) throw error;
  return data;
}
