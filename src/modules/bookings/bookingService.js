import { requireSupabase } from "../../lib/supabase";
import { getCurrentUser } from "../../lib/supabaseAuth";

export async function fetchBookingTimeline(bookingId) {
  if (!bookingId) throw new Error("Booking ID is required.");
  const { data, error } = await requireSupabase()
    .from("booking_status_history")
    .select("id,old_status,new_status,reason,metadata,created_at")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function uploadBookingWorkPhotos(bookingId, files) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Sign in to upload work photos.");
  const selected = Array.from(files || []).slice(0, 5);
  if (selected.length === 0) return [];
  const client = requireSupabase();
  const uploads = [];
  for (const file of selected) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Only JPEG, PNG and WebP photos are accepted.");
    if (file.size > 10 * 1024 * 1024) throw new Error("Each work photo must be 10 MB or smaller.");
    const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "-");
    const path = `${user.id}/${bookingId}/${Date.now()}-${safeName}`;
    const { error } = await client.storage.from("booking-work-photos").upload(path, file, { upsert: false });
    if (error) throw error;
    uploads.push(path);
  }
  return uploads;
}
