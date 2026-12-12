import { requireSupabase } from "../../lib/supabase";
import { getCurrentUser } from "../../lib/supabaseAuth";

export async function saveWorkerServices(providerId, services) {
  const client = requireSupabase();
  const user = await getCurrentUser();
  if (!user || user.id !== providerId) throw new Error("You can only manage your own worker services.");
  const rows = services.map((service) => ({
    provider_id: providerId,
    service_id: service.serviceId,
    is_primary: Boolean(service.isPrimary),
    experience_years: service.experienceYears == null ? null : Number(service.experienceYears),
    min_booking_amount: service.minBookingAmount == null ? null : Number(service.minBookingAmount),
    is_active: service.isActive !== false,
  }));
  const { error } = await client.from("provider_services").upsert(rows, { onConflict: "provider_id,service_id" });
  if (error) throw error;
}
