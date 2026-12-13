import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, CalendarDays, MapPin, RefreshCw, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { requireSupabase } from "../lib/supabase";
import { formatDashboardDate } from "../lib/adminDashboard";
import { reassignBooking } from "../modules/bookings/bookingAssignmentService";

function mapBooking(row) {
  let details;
  try {
    details = row.notes ? JSON.parse(row.notes) : {};
  } catch {
    details = { notes: row.notes };
  }
  return {
    ...row,
    service: details.service || row.booking_type,
    workDetails: details.problem || details.ritual || details.notes || "",
  };
}

function BookingAssignmentCard({ booking, providers, attempts, onRefresh }) {
  const [matches, setMatches] = useState([]);
  const [matchesOpen, setMatchesOpen] = useState(false);
  const [providerId, setProviderId] = useState("");
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [error, setError] = useState("");

  const candidates = useMemo(
    () => providers.filter((provider) => provider.is_available && provider.user_id !== booking.provider_id),
    [booking.provider_id, providers],
  );
  const matchedIds = useMemo(() => new Set(matches.map((provider) => provider.user_id)), [matches]);
  const otherCandidates = candidates.filter((provider) => !matchedIds.has(provider.user_id));

  const loadMatches = async () => {
    setLoadingMatches(true);
    setError("");
    try {
      const { data, error: matchError } = await requireSupabase()
        .rpc("match_booking_workers", { p_booking_id: booking.id });
      if (matchError) throw matchError;
      setMatches(data || []);
      setMatchesOpen(true);
    } catch (cause) {
      console.error("Could not load matching providers:", cause);
      setError(cause.message || "Matching providers could not be loaded.");
      setMatches([]);
      setMatchesOpen(true);
    } finally {
      setLoadingMatches(false);
    }
  };

  const assignProvider = async () => {
    if (!providerId) return;
    setAssigning(true);
    setError("");
    try {
      if (booking.provider_id) {
        const reason = window.prompt("Reason for reassignment:");
        if (!reason || reason.trim().length < 3) throw new Error("A reassignment reason is required.");
        await reassignBooking(booking.id, providerId, reason.trim(), `reassign:${booking.id}:${providerId}`);
      } else {
        const { error: assignmentError } = await requireSupabase().rpc("assign_booking", {
          p_booking_id: booking.id,
          p_provider_id: providerId,
        });
        if (assignmentError) throw assignmentError;
      }
      toast.success(booking.provider_id ? "Booking reassigned." : "Provider assigned.");
      setProviderId("");
      setMatchesOpen(false);
      await onRefresh();
    } catch (cause) {
      console.error("Booking assignment failed:", cause);
      setError(cause.message || "Provider could not be assigned.");
    } finally {
      setAssigning(false);
    }
  };

  const providerName = (id) => providers.find((provider) => provider.user_id === id)?.business_name || "Provider";
  const canAssign = ["PENDING", "CONFIRMED", "ASSIGNED", "ACCEPTED"].includes(booking.booking_status);
  const bookingAttempts = attempts
    .filter((attempt) => attempt.booking_id === booking.id)
    .sort((left, right) => new Date(right.assigned_at) - new Date(left.assigned_at));

  return (
    <article className="rounded-2xl border border-orange-100 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-bold text-[#171717]">{booking.service || "Service booking"}</h2>
          <p className="mt-1 flex items-center gap-1 text-sm text-slate-600">
            <CalendarDays className="h-4 w-4" />
            {booking.event_date || "Date flexible"}{booking.start_time ? ` · ${String(booking.start_time).slice(0, 5)}` : ""}
          </p>
        </div>
        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
          {String(booking.booking_status).replaceAll("_", " ")}
        </span>
      </div>

      <p className="mt-3 flex items-start gap-2 text-sm text-slate-700">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />
        <span>
          {booking.address || "Address not provided"}
          <span className="mt-1 block text-xs text-slate-500">
            {[booking.village, booking.panchayat, booking.block, booking.district, booking.city].filter(Boolean).join(", ")}
          </span>
        </span>
      </p>
      {booking.workDetails && <p className="mt-3 whitespace-pre-wrap text-sm text-slate-600">{booking.workDetails}</p>}
      <p className="mt-3 text-xs text-slate-500">
        Created {formatDashboardDate(booking.created_at)} · {booking.pricing_type || "FIXED"} pricing
      </p>

      {booking.provider_id && (
        <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
          Assigned to <strong>{providerName(booking.provider_id)}</strong>
        </div>
      )}

      {bookingAttempts.length > 0 && (
        <details className="mt-3 rounded-xl border border-slate-100 px-3 py-2">
          <summary className="cursor-pointer text-xs font-semibold text-slate-700">Assignment history ({bookingAttempts.length})</summary>
          <ul className="mt-2 space-y-1">
            {bookingAttempts.map((attempt) => (
              <li key={attempt.id} className="flex flex-wrap justify-between gap-2 text-xs text-slate-600">
                <span>{providerName(attempt.provider_id)} · {attempt.status} ({attempt.assignment_source})</span>
                <time>{formatDashboardDate(attempt.assigned_at)}</time>
              </li>
            ))}
          </ul>
        </details>
      )}

      {canAssign && (
        <div className="mt-4">
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={loadingMatches} onClick={() => void loadMatches()} className="rounded-lg border border-orange-300 px-3 py-2 text-sm font-semibold text-[#171717] disabled:opacity-50">
              {loadingMatches ? "Finding matches..." : matchesOpen ? "Refresh matches" : "Find matching providers"}
            </button>
            {booking.provider_id && <span className="self-center text-xs text-slate-500">Reassignment is allowed before work starts.</span>}
          </div>

          {matchesOpen && (
            <div className="mt-3 rounded-xl border border-orange-100 bg-orange-50 p-3">
              {matches.length === 0 && <p className="text-sm text-slate-600">{error ? "Automatic suggestions are unavailable; you can still use the admin override list." : "No untried provider matches meet this booking's service and location requirements."}</p>}
              {matches.length > 0 && (
                <ul className="space-y-2">
                  {matches.map((provider) => (
                    <li key={provider.user_id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-sm">
                      <span className="font-semibold text-slate-800">{provider.business_name} · {provider.vendor_type}</span>
                      <span className="text-xs text-slate-600">
                        Available · team of {provider.team_size || 1}
                        {provider.distance_km != null ? ` · ${Number(provider.distance_km).toFixed(1)} km` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {candidates.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <select value={providerId} onChange={(event) => setProviderId(event.target.value)} aria-label="Select provider to assign" className="min-w-60 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                    <option value="">Select a matching provider</option>
                    {matches.length > 0 && <optgroup label="Location and service matches">
                      {matches.map((provider) => <option key={provider.user_id} value={provider.user_id}>{provider.business_name} · {provider.vendor_type}{provider.distance_km != null ? ` · ${Number(provider.distance_km).toFixed(1)} km` : ""}</option>)}
                    </optgroup>}
                    {otherCandidates.length > 0 && <optgroup label="Admin override · other available providers">
                      {otherCandidates.map((provider) => <option key={provider.user_id} value={provider.user_id}>{provider.business_name} · {provider.vendor_type}</option>)}
                    </optgroup>}
                  </select>
                  <button type="button" disabled={!providerId || assigning} onClick={() => void assignProvider()} className="rounded-lg bg-[#171717] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
                    {assigning ? "Assigning..." : booking.provider_id ? "Reassign provider" : "Assign provider"}
                  </button>
                </div>
              )}
              {matches.length === 0 && candidates.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <select value={providerId} onChange={(event) => setProviderId(event.target.value)} aria-label="Select provider for manual override" className="min-w-60 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                    <option value="">Select available provider for override</option>
                    {candidates.map((provider) => <option key={provider.user_id} value={provider.user_id}>{provider.business_name} · {provider.vendor_type}</option>)}
                  </select>
                  <button type="button" disabled={!providerId || assigning} onClick={() => void assignProvider()} className="rounded-lg bg-[#171717] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
                    {assigning ? "Assigning..." : booking.provider_id ? "Reassign provider" : "Assign provider"}
                  </button>
                </div>
              )}
              {candidates.length === 0 && <p className="mt-2 text-sm text-slate-600">There are no other currently available approved providers.</p>}
            </div>
          )}
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    </article>
  );
}

export default function AdminBookings() {
  const [bookings, setBookings] = useState([]);
  const [providers, setProviders] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [filter, setFilter] = useState("ACTION");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadQueue = useCallback(async () => {
    try {
      setError("");
      const client = requireSupabase();
      const [bookingResult, providerResult] = await Promise.all([
        client.from("bookings").select("*").order("created_at", { ascending: false }).limit(200),
        client.from("vendor_profiles")
          .select("user_id,business_name,vendor_type,team_size,is_available,verification_status")
          .eq("verification_status", "APPROVED")
          .order("business_name")
          .limit(500),
      ]);
      if (bookingResult.error) throw bookingResult.error;
      if (providerResult.error) throw providerResult.error;
      const rows = bookingResult.data || [];
      const bookingIds = rows.map((row) => row.id);
      let attemptRows = [];
      if (bookingIds.length) {
        const { data, error: attemptsError } = await client
          .from("booking_assignment_attempts")
          .select("id,booking_id,provider_id,assignment_source,status,assigned_at,responded_at")
          .in("booking_id", bookingIds)
          .order("assigned_at", { ascending: false });
        if (attemptsError) throw attemptsError;
        attemptRows = data || [];
      }
      setBookings(rows.map(mapBooking));
      setProviders(providerResult.data || []);
      setAttempts(attemptRows);
    } catch (cause) {
      console.error("Booking queue could not be loaded:", cause);
      setError(cause.message || "Booking queue could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQueue();
    const client = requireSupabase();
    let active = true;
    const channel = client.channel("admin-booking-queue")
      .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, (payload) => {
        if (!active) return;
        if (payload.eventType === "INSERT") toast("New booking request received.", { icon: "📥" });
        void loadQueue();
      })
      .subscribe((status, subscriptionError) => {
        if (status === "CHANNEL_ERROR" && active) {
          console.error("Booking queue realtime subscription failed:", subscriptionError);
          setError("Live booking updates are unavailable. Use refresh to check for new requests.");
        }
      });
    return () => {
      active = false;
      void client.removeChannel(channel);
    };
  }, [loadQueue]);

  const visibleBookings = bookings.filter((booking) => {
    if (filter === "ACTION") return ["PENDING", "CONFIRMED", "ASSIGNED", "ACCEPTED"].includes(booking.booking_status);
    if (filter === "UNASSIGNED") return !booking.provider_id && ["PENDING", "CONFIRMED"].includes(booking.booking_status);
    if (filter === "ASSIGNED") return Boolean(booking.provider_id) && ["ASSIGNED", "ACCEPTED"].includes(booking.booking_status);
    return true;
  });

  return (
    <main className="min-h-screen bg-[#FFF2F2] px-4 pb-20 pt-24 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link to="/admin/dashboard" className="inline-flex items-center gap-2 text-sm font-semibold text-[#171717]"><ArrowLeft className="h-4 w-4" /> Admin dashboard</Link>
            <h1 className="mt-2 text-3xl font-bold text-[#171717]">Booking assignment queue</h1>
            <p className="mt-1 text-sm text-slate-600">New requests, location-aware provider matches, acceptance state and reassignment history.</p>
          </div>
          <button type="button" onClick={() => void loadQueue()} className="inline-flex items-center gap-2 rounded-lg border border-orange-200 bg-white px-4 py-2 text-sm font-semibold text-[#171717]">
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
        </header>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-emerald-700" />
          <span className="text-sm text-slate-700">{providers.filter((provider) => provider.is_available).length} approved provider(s) currently available</span>
          <select value={filter} onChange={(event) => setFilter(event.target.value)} className="ml-auto rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
            <option value="ACTION">Active assignment queue</option>
            <option value="UNASSIGNED">Needs assignment</option>
            <option value="ASSIGNED">Assigned / awaiting response</option>
            <option value="ALL">All bookings</option>
          </select>
        </div>

        {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
        {loading ? <p className="mt-8 text-center text-slate-600">Loading booking queue...</p>
          : visibleBookings.length === 0
            ? <div className="mt-8 rounded-2xl border border-dashed border-orange-200 bg-white p-8 text-center text-slate-600">No bookings in this queue.</div>
            : <div className="mt-5 space-y-4">
              {visibleBookings.map((booking) => (
                <BookingAssignmentCard
                  key={booking.id}
                  booking={booking}
                  providers={providers}
                  attempts={attempts}
                  onRefresh={loadQueue}
                />
              ))}
            </div>}
      </div>
    </main>
  );
}
