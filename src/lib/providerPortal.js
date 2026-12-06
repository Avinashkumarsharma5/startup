import { requireSupabase } from "./supabase";

export async function fetchProviderPortalData(providerId) {
  const client = requireSupabase();
  const results = await Promise.all([
    client.rpc("provider_dashboard_summary"),
    client.rpc("provider_payment_history"),
    client.from("payout_ledger")
      .select("id,booking_id,gross_amount,platform_commission,provider_payout,status,paid_at,created_at")
      .eq("provider_id", providerId)
      .order("created_at", { ascending: false })
      .limit(100),
    client.from("provider_payout_requests")
      .select("id,amount,status,external_reference,operations_note,created_at,updated_at,settled_at")
      .eq("provider_id", providerId)
      .order("created_at", { ascending: false })
      .limit(50),
    client.from("reviews")
      .select("id,rating,comment,created_at")
      .eq("provider_id", providerId)
      .order("created_at", { ascending: false })
      .limit(50),
    client.from("provider_service_prices")
      .select("id,service_id,price,pricing_unit,is_active")
      .eq("provider_id", providerId)
      .order("created_at", { ascending: false }),
    client.from("services").select("id,name").eq("is_active", true).order("name"),
    client.from("provider_working_hours")
      .select("weekday,opens_at,closes_at,is_closed")
      .eq("provider_id", providerId)
      .order("weekday"),
    client.from("provider_unavailability")
      .select("id,starts_on,ends_on,reason")
      .eq("provider_id", providerId)
      .order("starts_on", { ascending: true }),
    client.from("provider_document_expiries")
      .select("id,document_key,expires_on")
      .eq("provider_id", providerId)
      .order("expires_on"),
    client.from("bookings")
      .select("id,booking_type,event_date,total_amount,booking_status,created_at")
      .eq("provider_id", providerId)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  for (const result of results) {
    if (result.error) throw result.error;
  }
  const [
    summary,
    payments,
    payouts,
    payoutRequests,
    reviews,
    prices,
    services,
    workingHours,
    unavailability,
    documentExpiries,
    bookings,
  ] = results.map((result) => result.data || []);

  const serviceNames = new Map(services.map((service) => [service.id, service.name]));
  return {
    summary,
    payments,
    payouts,
    payoutRequests,
    reviews,
    prices: prices.map((price) => ({ ...price, serviceName: serviceNames.get(price.service_id) || "Service" })),
    services,
    workingHours,
    unavailability,
    documentExpiries,
    bookings,
  };
}

export async function requestProviderPayout() {
  const { data, error } = await requireSupabase().rpc("request_provider_payout");
  if (error) throw error;
  return data;
}

export async function saveProviderWorkingHours(providerId, hours) {
  const rows = hours.map((day) => ({
    provider_id: providerId,
    weekday: day.weekday,
    opens_at: day.is_closed ? null : day.opens_at,
    closes_at: day.is_closed ? null : day.closes_at,
    is_closed: day.is_closed,
    updated_at: new Date().toISOString(),
  }));
  const { error } = await requireSupabase()
    .from("provider_working_hours")
    .upsert(rows, { onConflict: "provider_id,weekday" });
  if (error) throw error;
}

export function calculateProfileCompletion(profile, portalData) {
  const checks = [
    Boolean(profile.business_name),
    Boolean(profile.vendor_type),
    Boolean(profile.description),
    Boolean(profile.phone),
    Boolean(profile.email),
    Boolean(profile.city && profile.state),
    Boolean(profile.district),
    Array.isArray(profile.services) && profile.services.length > 0,
    Boolean(profile.profile_photo_url),
    Number(profile.service_radius) > 0,
    portalData.prices.length > 0,
    portalData.workingHours.length === 7,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}
