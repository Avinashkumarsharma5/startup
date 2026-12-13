import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, Briefcase, CalendarDays, CheckCircle, Clock3, FileText, MapPin, Mail, Phone, ShieldCheck, Star, User, Wallet } from "lucide-react";
import { requireSupabase } from "../lib/supabase";
import { getCurrentUser } from "../lib/supabaseAuth";
import { fetchProviderBookings, subscribeToProviderBookings, submitBookingQuotation, updateUserBooking } from "../lib/bookings";
import { startProviderLocationSharing } from "../lib/liveLocations";
import { calculateProfileCompletion, fetchProviderPortalData, requestProviderPayout, saveProviderWorkingHours } from "../lib/providerPortal";
import { acceptBookingAssignment, rejectBookingAssignment } from "../modules/bookings/bookingAssignmentService";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function defaultWorkingHours(hours = []) {
  const savedHours = new Map(hours.map((day) => [day.weekday, day]));
  return WEEKDAYS.map((_, weekday) => {
    const saved = savedHours.get(weekday);
    return {
      weekday,
      opens_at: saved?.opens_at?.slice(0, 5) || "09:00",
      closes_at: saved?.closes_at?.slice(0, 5) || "17:00",
      is_closed: saved?.is_closed ?? false,
    };
  });
}

export default function ServiceProviderProfile() {
  const [vendorData, setVendorData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState([]);
  const [errorMessage, setErrorMessage] = useState("");
  const [availabilitySaving, setAvailabilitySaving] = useState(false);
  const [teamSaving, setTeamSaving] = useState(false);
  const [teamSize, setTeamSize] = useState("1");
  const [teamMembers, setTeamMembers] = useState("");
  const [serviceRadius, setServiceRadius] = useState("");
  const [coverageSaving, setCoverageSaving] = useState(false);
  const [coverageLocating, setCoverageLocating] = useState(false);
  const [portalData, setPortalData] = useState({
    summary: {},
    payments: [], payouts: [], payoutRequests: [], reviews: [], prices: [], services: [],
    workingHours: [], unavailability: [], documentExpiries: [], bookings: [],
  });
  const [hoursDraft, setHoursDraft] = useState(defaultWorkingHours());
  const [servicePrice, setServicePrice] = useState({ serviceId: "", price: "", unit: "per_job" });
  const [documentExpiry, setDocumentExpiry] = useState({ key: "Business proof", expiresOn: "" });
  const [leaveForm, setLeaveForm] = useState({ startsOn: "", endsOn: "", reason: "" });
  const [portalSaving, setPortalSaving] = useState(false);
  const [payoutRequesting, setPayoutRequesting] = useState(false);
  const locationStop = useRef(null);
  const subscriptionStop = useRef(null);

  useEffect(() => {
    const loadVendor = async () => {
      const user = await getCurrentUser();
      if (!user) {
        setLoading(false);
        return;
      }

      subscriptionStop.current = subscribeToProviderBookings(user.id, setBookings, (error) => {
        console.error("Unable to load assigned bookings:", error);
        setErrorMessage("Bookings could not be refreshed. Please reload the page.");
      });

      try {
        const { data, error } = await requireSupabase().from("vendor_profiles").select("*").eq("user_id", user.id).maybeSingle();
        if (error) throw error;
        const { data: coverageRows, error: coverageError } = await requireSupabase()
          .rpc("get_provider_service_coverage", { p_provider_id: user.id });
        if (coverageError) throw coverageError;
        const coverage = coverageRows?.[0];
        setVendorData(data ? {
          ...data, uid: user.id, name: data.business_name, vendorType: data.vendor_type,
          location: [data.city, data.state].filter(Boolean).join(", "), email: data.email || user.email,
          latitude: coverage?.latitude ?? null, longitude: coverage?.longitude ?? null,
          service_radius: coverage?.service_radius_km ?? data.service_radius,
        } : null);
        if (data) {
          setTeamSize(String(data.team_size || 1));
          setTeamMembers(Array.isArray(data.team_members) ? data.team_members.join(", ") : "");
          const radius = coverage?.service_radius_km ?? data.service_radius;
          setServiceRadius(radius == null ? "" : String(radius));
        }
        const providerPortal = await fetchProviderPortalData(user.id);
        setPortalData(providerPortal);
        setHoursDraft(defaultWorkingHours(providerPortal.workingHours));
      } catch (error) {
        console.error("Unable to load vendor profile:", error);
        setErrorMessage(error.message || "Vendor dashboard data could not be loaded.");
      } finally {
        setLoading(false);
      }
    };

    loadVendor();
    return () => { subscriptionStop.current?.(); void locationStop.current?.(); };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-amber-50 p-6">
        <div className="mx-auto max-w-3xl rounded-2xl bg-white p-6 shadow-sm">
          <p className="text-slate-600">Loading vendor dashboard...</p>
        </div>
      </div>
    );
  }

  if (!vendorData) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 to-amber-50 p-6">
        <div className="mx-auto max-w-3xl rounded-2xl bg-white p-8 text-center shadow-sm">
          <ShieldCheck className="mx-auto mb-4 h-12 w-12 text-orange-500" />
          <h1 className="text-2xl font-bold text-[#171717]">Vendor dashboard unavailable</h1>
          <p className="mt-3 text-slate-600">No approved vendor profile is available yet for this account.</p>
        </div>
      </div>
    );
  }

  const serviceList = Array.isArray(vendorData.services) && vendorData.services.length
    ? vendorData.services.join(", ")
    : "No services added yet.";
  const accountType = vendorData.account_type === "CONTRACTOR" ? "Contractor / Team Leader" : "Individual Worker";

  const toggleAvailability = async () => {
    setAvailabilitySaving(true);
    try {
      const nextAvailable = vendorData.is_available === false;
      const { error } = await requireSupabase().rpc("update_provider_availability", { p_is_available: nextAvailable });
      if (error) throw error;
      setVendorData((current) => ({ ...current, is_available: nextAvailable }));
    } catch (error) {
      console.error("Availability update failed:", error);
      setErrorMessage(error.message || "Availability could not be updated.");
    } finally {
      setAvailabilitySaving(false);
    }
  };

  const refreshProviderBookings = async () => {
    const user = await getCurrentUser();
    if (!user) return;
    setBookings(await fetchProviderBookings(user.id));
    await refreshPortal();
  };

  const saveCoverage = async () => {
    const radiusKm = Number(serviceRadius);
    if (!Number.isFinite(radiusKm) || radiusKm < 1 || radiusKm > 500) {
      setErrorMessage("Enter a service radius between 1 and 500 km.");
      return;
    }
    setCoverageSaving(true);
    try {
      const { error } = await requireSupabase().rpc("update_provider_service_coverage", {
        p_service_radius_km: radiusKm,
        p_latitude: vendorData.latitude ?? null,
        p_longitude: vendorData.longitude ?? null,
      });
      if (error) throw error;
      setVendorData((current) => ({ ...current, service_radius: radiusKm }));
      setErrorMessage("");
    } catch (error) {
      console.error("Service coverage update failed:", error);
      setErrorMessage(error.message || "Service coverage could not be updated.");
    } finally {
      setCoverageSaving(false);
    }
  };

  const captureServiceLocation = () => {
    if (!navigator.geolocation) {
      setErrorMessage("This browser does not support location access.");
      return;
    }
    setCoverageLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setVendorData((current) => ({ ...current, latitude: coords.latitude, longitude: coords.longitude }));
        setCoverageLocating(false);
      },
      (error) => {
        setErrorMessage(error.message || "Service location could not be read.");
        setCoverageLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 },
    );
  };

  const saveTeamDetails = async () => {
    setTeamSaving(true);
    try {
      const parsedTeamSize = Math.max(1, Math.min(500, Number(teamSize || 1)));
      const members = teamMembers.split(",").map((name) => name.trim()).filter(Boolean);
      const { error } = await requireSupabase()
        .from("vendor_profiles")
        .update({ team_size: parsedTeamSize, team_members: members, updated_at: new Date().toISOString() })
        .eq("user_id", vendorData.uid);
      if (error) throw error;
      setTeamSize(String(parsedTeamSize));
      setTeamMembers(members.join(", "));
    } catch (error) {
      console.error("Team update failed:", error);
      setErrorMessage(error.message || "Team details could not be updated.");
    } finally {
      setTeamSaving(false);
    }
  };

  const refreshPortal = async () => {
    const providerPortal = await fetchProviderPortalData(vendorData.uid);
    setPortalData(providerPortal);
    setHoursDraft(defaultWorkingHours(providerPortal.workingHours));
  };

  const saveWorkingHours = async () => {
    setPortalSaving(true);
    try {
      await saveProviderWorkingHours(vendorData.uid, hoursDraft);
      await refreshPortal();
      setErrorMessage("");
    } catch (error) {
      console.error("Working hours update failed:", error);
      setErrorMessage(error.message || "Working hours could not be saved.");
    } finally {
      setPortalSaving(false);
    }
  };

  const saveServicePrice = async (event) => {
    event.preventDefault();
    const amount = Number(servicePrice.price);
    if (!servicePrice.serviceId || !Number.isFinite(amount) || amount <= 0) {
      setErrorMessage("Choose a service and enter a price greater than zero.");
      return;
    }
    setPortalSaving(true);
    try {
      const { error } = await requireSupabase().from("provider_service_prices").upsert({
        provider_id: vendorData.uid,
        service_id: servicePrice.serviceId,
        price: amount,
        pricing_unit: servicePrice.unit,
        is_active: true,
        updated_at: new Date().toISOString(),
      }, { onConflict: "provider_id,service_id,pricing_unit" });
      if (error) throw error;
      setServicePrice((current) => ({ ...current, price: "" }));
      await refreshPortal();
      setErrorMessage("");
    } catch (error) {
      console.error("Service price update failed:", error);
      setErrorMessage(error.message || "Service price could not be saved.");
    } finally {
      setPortalSaving(false);
    }
  };

  const saveDocumentExpiry = async (event) => {
    event.preventDefault();
    if (!documentExpiry.expiresOn) {
      setErrorMessage("Choose an expiry date to save an alert.");
      return;
    }
    setPortalSaving(true);
    try {
      const { error } = await requireSupabase().from("provider_document_expiries").upsert({
        provider_id: vendorData.uid,
        document_key: documentExpiry.key,
        expires_on: documentExpiry.expiresOn,
        updated_at: new Date().toISOString(),
      }, { onConflict: "provider_id,document_key" });
      if (error) throw error;
      setDocumentExpiry((current) => ({ ...current, expiresOn: "" }));
      await refreshPortal();
      setErrorMessage("");
    } catch (error) {
      console.error("Document expiry update failed:", error);
      setErrorMessage(error.message || "Expiry reminder could not be saved.");
    } finally {
      setPortalSaving(false);
    }
  };

  const addLeave = async (event) => {
    event.preventDefault();
    if (!leaveForm.startsOn || !leaveForm.endsOn || leaveForm.endsOn < leaveForm.startsOn) {
      setErrorMessage("Choose a valid leave date range.");
      return;
    }
    setPortalSaving(true);
    try {
      const { error } = await requireSupabase().from("provider_unavailability").insert({
        provider_id: vendorData.uid,
        starts_on: leaveForm.startsOn,
        ends_on: leaveForm.endsOn,
        reason: leaveForm.reason.trim() || null,
      });
      if (error) throw error;
      setLeaveForm({ startsOn: "", endsOn: "", reason: "" });
      await refreshPortal();
      setErrorMessage("");
    } catch (error) {
      console.error("Unavailable dates update failed:", error);
      setErrorMessage(error.message || "Unavailable dates could not be saved.");
    } finally {
      setPortalSaving(false);
    }
  };

  const removeLeave = async (id) => {
    setPortalSaving(true);
    try {
      const { error } = await requireSupabase().from("provider_unavailability").delete().eq("id", id);
      if (error) throw error;
      await refreshPortal();
    } catch (error) {
      console.error("Unavailable dates removal failed:", error);
      setErrorMessage(error.message || "Unavailable dates could not be removed.");
    } finally {
      setPortalSaving(false);
    }
  };

  const submitPayoutRequest = async () => {
    setPayoutRequesting(true);
    try {
      await requestProviderPayout();
      await refreshPortal();
      setErrorMessage("");
    } catch (error) {
      console.error("Payout request failed:", error);
      setErrorMessage(error.message || "Payout request could not be submitted.");
    } finally {
      setPayoutRequesting(false);
    }
  };

  const completedBookings = portalData.bookings.filter((booking) => booking.booking_status === "COMPLETED");
  const completedJobCount = Number(portalData.summary.completedJobs || 0);
  const earnedTotal = Number(portalData.summary.earnedTotal || 0);
  const paidOutTotal = Number(portalData.summary.paidOutTotal || 0);
  const payoutEligible = Number(portalData.summary.eligiblePayout || 0);
  const completionScore = calculateProfileCompletion(vendorData, portalData);
  const averageRating = portalData.summary.averageRating == null
    ? null
    : Number(portalData.summary.averageRating).toFixed(1);

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-amber-50 pb-20 pt-16">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl bg-white shadow-xl">
          <div className="h-28 bg-gradient-to-r from-orange-500 to-amber-500" />
          <div className="px-6 pb-8">
            <div className="-mt-12 flex items-center gap-4">
              <div className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-white bg-orange-100 text-2xl font-bold text-orange-700">
                {vendorData.name?.charAt(0)?.toUpperCase() || <User className="h-8 w-8" />}
              </div>
              <div>
                <h1 className="text-2xl font-bold text-[#171717]">{vendorData.name || "Vendor"}</h1>
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Briefcase className="h-4 w-4 text-orange-500" />
                  <span>{vendorData.vendorType || "Vendor"}</span>
                  <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-700">
                    Approved
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">
                    {accountType}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-8 grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <h2 className="mb-3 text-lg font-semibold text-[#171717]">Business info</h2>
                <div className="space-y-3 text-sm text-slate-600">
                  <div className="flex items-center gap-2"><Mail className="h-4 w-4 text-orange-500" /> {vendorData.email || "No email available"}</div>
                  <div className="flex items-center gap-2"><Phone className="h-4 w-4 text-orange-500" /> {vendorData.phone || "No phone available"}</div>
                  <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-orange-500" /> {vendorData.location || "Location not set"}</div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <h2 className="mb-3 text-lg font-semibold text-[#171717]">Service details</h2>
                <p className="text-sm text-slate-600">{serviceList}</p>
              </div>
            </div>
            {errorMessage && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">{errorMessage}</p>}

            <section className="mt-6 rounded-2xl border border-orange-200 bg-orange-50 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-[#171717]">Profile completion</h2>
                  <p className="mt-1 text-sm text-slate-600">Complete your service details to help customers understand your offering.</p>
                </div>
                <span className="text-2xl font-bold text-[#171717]">{completionScore}%</span>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white">
                <div className="h-full rounded-full bg-emerald-500" style={{ width: `${completionScore}%` }} />
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <SummaryMetric label="Completed jobs" value={completedJobCount} icon={CheckCircle} />
                <SummaryMetric label="Average rating" value={averageRating ? `${averageRating} / 5` : "No reviews"} icon={Star} />
                <SummaryMetric label="Earnings in ledger" value={`₹${earnedTotal.toLocaleString("en-IN")}`} icon={Wallet} />
              </div>
            </section>

            <div className="mt-8 rounded-2xl border border-dashed border-orange-200 bg-orange-50 p-5 text-center">
              <div className="flex flex-col items-center justify-between gap-3 sm:flex-row sm:text-left">
                <div>
                  <p className="text-sm font-semibold text-slate-800">Job availability</p>
                  <p className="mt-1 text-sm text-slate-600">
                    {vendorData.is_available === false ? "You are currently not receiving new matches." : "You are available to receive new job matches."}
                  </p>
                </div>
                <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
                  <h2 className="text-lg font-semibold text-[#171717]">Service coverage</h2>
                  <p className="mt-1 text-sm text-slate-600">Nearby search uses your saved coordinates and this maximum travel radius. You can update your location at any time.</p>
                  <div className="mt-4 flex flex-wrap items-end gap-3">
                    <label className="min-w-48 flex-1 text-sm font-medium text-slate-700">
                      Maximum travel radius (km)
                      <input type="number" min="1" max="500" step="1" value={serviceRadius} onChange={(event) => setServiceRadius(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
                    </label>
                    <button type="button" disabled={coverageLocating} onClick={captureServiceLocation} className="rounded-lg border border-orange-300 px-3 py-2 text-sm font-semibold text-[#171717] disabled:opacity-50">
                      {coverageLocating ? "Locating..." : vendorData.latitude != null ? "Refresh coordinates" : "Set service coordinates"}
                    </button>
                    <button type="button" disabled={coverageSaving} onClick={() => void saveCoverage()} className="rounded-lg bg-[#171717] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                      {coverageSaving ? "Saving..." : "Save coverage"}
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    {vendorData.latitude != null && vendorData.longitude != null
                      ? `Coordinates saved (${Number(vendorData.latitude).toFixed(3)}, ${Number(vendorData.longitude).toFixed(3)}).`
                      : "No coordinates saved. District/locality matches still work; GPS distance matching will not include this profile."}
                  </p>
                </section>
                <button
                  type="button"
                  disabled={availabilitySaving}
                  onClick={() => void toggleAvailability()}
                  className={`rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 ${vendorData.is_available === false ? "bg-slate-500" : "bg-emerald-600"}`}
                >
                  {availabilitySaving ? "Saving..." : vendorData.is_available === false ? "Go available" : "Go unavailable"}
                </button>
              </div>
            </div>
            {vendorData.account_type === "CONTRACTOR" && (
              <section className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5">
                <h2 className="text-lg font-semibold text-[#171717]">Contractor team</h2>
                <div className="mt-4 grid gap-4 md:grid-cols-[150px_1fr]">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">Team size</label>
                    <input type="number" min="1" max="500" value={teamSize} onChange={(event) => setTeamSize(event.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">Team member names / skills</label>
                    <input value={teamMembers} onChange={(event) => setTeamMembers(event.target.value)} placeholder="Ramesh - Mason, Suresh - Labour" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                  </div>
                </div>
                <button type="button" disabled={teamSaving} onClick={() => void saveTeamDetails()} className="mt-4 rounded-lg bg-[#171717] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                  {teamSaving ? "Saving..." : "Save team details"}
                </button>
              </section>
            )}
            <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2">
                <Clock3 className="h-5 w-5 text-orange-600" />
                <h2 className="text-lg font-semibold text-[#171717]">Working hours</h2>
              </div>
              <p className="mt-1 text-sm text-slate-600">These hours and leave dates are considered when matching future bookings. Unsaved default hours are only suggestions.</p>
              <div className="mt-4 space-y-2">
                {hoursDraft.map((day) => (
                  <div key={day.weekday} className="grid items-center gap-2 rounded-xl bg-slate-50 p-3 sm:grid-cols-[1fr_auto_1fr_1fr]">
                    <span className="text-sm font-medium">{WEEKDAYS[day.weekday]}</span>
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={day.is_closed} onChange={(event) => setHoursDraft((current) => current.map((item) => item.weekday === day.weekday ? { ...item, is_closed: event.target.checked } : item))} />
                      Closed
                    </label>
                    <input type="time" aria-label={`${WEEKDAYS[day.weekday]} opens`} disabled={day.is_closed} value={day.opens_at} onChange={(event) => setHoursDraft((current) => current.map((item) => item.weekday === day.weekday ? { ...item, opens_at: event.target.value } : item))} className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm disabled:opacity-50" />
                    <input type="time" aria-label={`${WEEKDAYS[day.weekday]} closes`} disabled={day.is_closed} value={day.closes_at} onChange={(event) => setHoursDraft((current) => current.map((item) => item.weekday === day.weekday ? { ...item, closes_at: event.target.value } : item))} className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm disabled:opacity-50" />
                  </div>
                ))}
              </div>
              <button type="button" disabled={portalSaving} onClick={() => void saveWorkingHours()} className="mt-4 rounded-lg bg-[#171717] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {portalSaving ? "Saving..." : "Save working hours"}
              </button>
            </section>

            <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-5 w-5 text-orange-600" />
                <h2 className="text-lg font-semibold text-[#171717]">Leave / unavailable calendar</h2>
              </div>
              <form onSubmit={(event) => void addLeave(event)} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="text-sm">From<input type="date" required value={leaveForm.startsOn} onChange={(event) => setLeaveForm((current) => ({ ...current, startsOn: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
                <label className="text-sm">To<input type="date" required min={leaveForm.startsOn || undefined} value={leaveForm.endsOn} onChange={(event) => setLeaveForm((current) => ({ ...current, endsOn: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
                <label className="text-sm">Reason (optional)<input maxLength="240" value={leaveForm.reason} onChange={(event) => setLeaveForm((current) => ({ ...current, reason: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
                <button type="submit" disabled={portalSaving} className="self-end rounded-lg bg-[#171717] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Add unavailable dates</button>
              </form>
              <div className="mt-4 space-y-2">
                {portalData.unavailability.length === 0 ? <p className="text-sm text-slate-500">No leave dates saved.</p> : portalData.unavailability.map((leave) => (
                  <div key={leave.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-sm">
                    <span>{leave.starts_on} – {leave.ends_on}{leave.reason ? ` · ${leave.reason}` : ""}</span>
                    <button type="button" disabled={portalSaving} onClick={() => void removeLeave(leave.id)} className="text-xs font-semibold text-red-700">Remove</button>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-semibold text-[#171717]">Service-wise pricing</h2>
              <p className="mt-1 text-sm text-slate-600">Indicative prices only; final booking totals remain calculated and confirmed by the platform workflow.</p>
              <form onSubmit={(event) => void saveServicePrice(event)} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="text-sm">Service
                  <select required value={servicePrice.serviceId} onChange={(event) => setServicePrice((current) => ({ ...current, serviceId: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
                    <option value="">Select a service</option>
                    {portalData.services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
                  </select>
                </label>
                <label className="text-sm">Price (₹)<input type="number" min="0.01" step="0.01" required value={servicePrice.price} onChange={(event) => setServicePrice((current) => ({ ...current, price: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" /></label>
                <label className="text-sm">Unit
                  <select value={servicePrice.unit} onChange={(event) => setServicePrice((current) => ({ ...current, unit: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
                    <option value="per_job">Per job</option><option value="per_hour">Per hour</option><option value="per_day">Per day</option><option value="per_sqft">Per sq. ft.</option><option value="per_visit">Per visit</option>
                  </select>
                </label>
                <button type="submit" disabled={portalSaving || !portalData.services.length} className="self-end rounded-lg bg-[#171717] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Save price</button>
              </form>
              {!portalData.services.length && <p className="mt-3 text-sm text-amber-700">No active catalog services are available to price yet.</p>}
              <div className="mt-4 space-y-2">
                {portalData.prices.map((price) => (
                  <div key={price.id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-slate-50 p-3 text-sm">
                    <span>{price.serviceName} · {price.pricing_unit.replaceAll("_", " ")}</span>
                    <b>₹{Number(price.price).toLocaleString("en-IN")}</b>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-orange-600" />
                <h2 className="text-lg font-semibold text-[#171717]">Document expiry alerts</h2>
              </div>
              <p className="mt-1 text-sm text-slate-600">Save expiry dates only for documents that have one. This stores reminder metadata, not document files or numbers.</p>
              <form onSubmit={(event) => void saveDocumentExpiry(event)} className="mt-4 grid gap-3 sm:grid-cols-3">
                <select value={documentExpiry.key} onChange={(event) => setDocumentExpiry((current) => ({ ...current, key: event.target.value }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  <option>Business proof</option><option>Trade license</option><option>Professional license</option><option>Insurance</option><option>Other document</option>
                </select>
                <input type="date" required value={documentExpiry.expiresOn} onChange={(event) => setDocumentExpiry((current) => ({ ...current, expiresOn: event.target.value }))} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <button type="submit" disabled={portalSaving} className="rounded-lg bg-[#171717] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Save expiry reminder</button>
              </form>
              <div className="mt-4 space-y-2">
                {portalData.documentExpiries.length === 0 ? <p className="text-sm text-slate-500">No expiry reminders added.</p> : portalData.documentExpiries.map((document) => {
                  const daysLeft = Math.ceil((new Date(`${document.expires_on}T00:00:00`) - new Date(new Date().toDateString())) / 86400000);
                  const urgent = daysLeft <= 30;
                  return <div key={document.id} className={`flex items-center justify-between gap-2 rounded-xl p-3 text-sm ${urgent ? "bg-amber-50 text-amber-900" : "bg-slate-50 text-slate-700"}`}>
                    <span className="flex items-center gap-2">{urgent && <AlertTriangle className="h-4 w-4" />}{document.document_key} · expires {document.expires_on}</span>
                    <span className="font-semibold">{daysLeft < 0 ? "Expired" : daysLeft === 0 ? "Expires today" : daysLeft <= 30 ? `${daysLeft} days left` : "Upcoming"}</span>
                  </div>;
                })}
              </div>
            </section>

            <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-[#171717]">Earnings, completed jobs & payouts</h2>
                  <p className="mt-1 text-sm text-slate-600">Amounts shown come from verified payment and payout ledger records.</p>
                </div>
                <button type="button" disabled={payoutRequesting || payoutEligible <= 0} onClick={() => void submitPayoutRequest()} className="rounded-lg bg-[#171717] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                  {payoutRequesting ? "Submitting..." : `Request payout · ₹${payoutEligible.toLocaleString("en-IN")}`}
                </button>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <SummaryMetric label="Ledger earnings" value={`₹${earnedTotal.toLocaleString("en-IN")}`} icon={Wallet} />
                <SummaryMetric label="Settled to date" value={`₹${paidOutTotal.toLocaleString("en-IN")}`} icon={CheckCircle} />
                <SummaryMetric label="Completed jobs" value={completedJobCount} icon={Briefcase} />
              </div>
              <p className="mt-3 text-xs text-slate-500">A payout request is not a transfer. Operations must settle it through the configured payout process and record the settlement.</p>
              <h3 className="mt-5 font-semibold text-slate-800">Payment history</h3>
              <div className="mt-2 space-y-2">
                {portalData.payments.length === 0 ? <p className="text-sm text-slate-500">No provider payments recorded.</p> : portalData.payments.map((payment, index) => (
                  <div key={`${payment.booking_id}-${index}`} className="flex flex-wrap justify-between gap-2 rounded-xl bg-slate-50 p-3 text-sm">
                    <span>{payment.booking_type} · {new Date(payment.payment_date).toLocaleDateString("en-IN")}</span>
                    <span className="font-semibold">₹{Number(payment.amount).toLocaleString("en-IN")} · {payment.status}</span>
                  </div>
                ))}
              </div>
              <h3 className="mt-5 font-semibold text-slate-800">Payout settlement tracking</h3>
              <div className="mt-2 space-y-2">
                {portalData.payoutRequests.length === 0 ? <p className="text-sm text-slate-500">No payout requests submitted.</p> : portalData.payoutRequests.map((request) => (
                  <div key={request.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 p-3 text-sm">
                    <span>₹{Number(request.amount).toLocaleString("en-IN")} · requested {new Date(request.created_at).toLocaleDateString("en-IN")}</span>
                    <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">{request.status}{request.external_reference ? ` · ${request.external_reference}` : ""}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2">
                <Star className="h-5 w-5 text-amber-500" />
                <h2 className="text-lg font-semibold text-[#171717]">Customer reviews</h2>
              </div>
              <div className="mt-3 space-y-3">
                {portalData.reviews.length === 0 ? <p className="text-sm text-slate-500">No customer reviews yet.</p> : portalData.reviews.map((review) => (
                  <article key={review.id} className="rounded-xl bg-slate-50 p-4">
                    <div className="flex items-center justify-between gap-2"><span className="font-semibold text-amber-700">{review.rating} / 5 ★</span><time className="text-xs text-slate-500">{new Date(review.created_at).toLocaleDateString("en-IN")}</time></div>
                    {review.comment && <p className="mt-2 text-sm text-slate-700">{review.comment}</p>}
                  </article>
                ))}
              </div>
            </section>

            <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-semibold text-[#171717]">Completed jobs report · {completedJobCount} total</h2>
              {completedBookings.length === 0 ? <p className="mt-3 text-sm text-slate-500">No completed jobs recorded yet.</p> : (
                <div className="mt-3 space-y-2">
                  {completedBookings.map((booking) => (
                    <div key={booking.id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-slate-50 p-3 text-sm">
                      <span>{booking.booking_type} · {booking.event_date || new Date(booking.created_at).toLocaleDateString("en-IN")}</span>
                      <b>₹{Number(booking.total_amount || 0).toLocaleString("en-IN")}</b>
                    </div>
                  ))}
                </div>
              )}
            </section>
            <section className="mt-8">
              <h2 className="mb-3 text-lg font-semibold text-[#171717]">Assigned bookings</h2>
              {bookings.length === 0 ? <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">No bookings are assigned to you yet.</p> : <div className="space-y-3">
                {bookings.map((booking) => <ProviderBookingCard key={booking.id} booking={booking} onError={setErrorMessage} onBookingUpdated={refreshProviderBookings} />)}
              </div>}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

function SummaryMetric({ label, value, icon: Icon }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-white p-3">
      <div className="flex items-center gap-2 text-slate-500"><Icon className="h-4 w-4" /><span className="text-xs">{label}</span></div>
      <p className="mt-1 text-lg font-bold text-slate-800">{value}</p>
    </div>
  );
}

function ProviderBookingCard({ booking, onError, onBookingUpdated }) {
  const [busy, setBusy] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [quoteAmount, setQuoteAmount] = useState("");
  const [quoteItems, setQuoteItems] = useState("");
  const [quoteNotes, setQuoteNotes] = useState("");
  const stopLocation = useRef(null);
  useEffect(() => () => { void stopLocation.current?.(); }, []);
  useEffect(() => {
    const status = booking.status?.toUpperCase().replaceAll(" ", "_");
    if (["COMPLETED", "CANCELLED", "REJECTED"].includes(status) && stopLocation.current) {
      void stopLocation.current();
      stopLocation.current = null;
      setSharing(false);
    }
  }, [booking.status]);
  const actions = {
    ASSIGNED: ["ACCEPTED", "REJECTED"], ACCEPTED: ["ON_THE_WAY"], ON_THE_WAY: ["ARRIVED"],
    ARRIVED: ["IN_PROGRESS"], IN_PROGRESS: ["COMPLETED"],
  }[booking.status?.toUpperCase().replaceAll(" ", "_")] || [];
  const transition = async (next) => {
    setBusy(true);
    try {
      if (next === "ACCEPTED") {
        await acceptBookingAssignment(booking.id, `accept:${booking.id}:${Date.now()}`);
      } else if (next === "REJECTED") {
        const reason = window.prompt("Reason for declining this assignment (optional):") || null;
        await rejectBookingAssignment(booking.id, reason);
      } else {
        await updateUserBooking(booking.id, { booking_status: next });
      }
      onError("");
      try {
        await onBookingUpdated?.();
      } catch (refreshError) {
        console.error("Booking was updated but the provider list could not be refreshed:", refreshError);
        onError("Booking was updated, but the list could not refresh. Reload the page to see the latest assignment.");
      }
      if (["COMPLETED", "REJECTED"].includes(next)) { await stopLocation.current?.(); stopLocation.current = null; setSharing(false); }
    } catch (error) { console.error("Booking update failed:", error); onError(error.message || "Booking could not be updated."); }
    finally { setBusy(false); }
  };
  const toggleLocation = async () => {
    try {
      if (sharing) { await stopLocation.current?.(); stopLocation.current = null; setSharing(false); }
      else { stopLocation.current = await startProviderLocationSharing(booking.id, (error) => onError(error.message || "Location update failed.")); setSharing(true); }
    } catch (error) { onError(error.message || "Location sharing could not start. Check browser location permission."); }
  };
  const submitQuote = async () => {
    setBusy(true);
    try {
      const items = quoteItems.split("\n").map((line) => line.trim()).filter(Boolean).map((name) => ({ name }));
      await submitBookingQuotation(booking.id, quoteAmount, items, quoteNotes);
      onError("");
      setQuoteAmount("");
      setQuoteItems("");
      setQuoteNotes("");
    } catch (error) {
      console.error("Quotation submission failed:", error);
      onError(error.message || "Quotation could not be submitted.");
    } finally {
      setBusy(false);
    }
  };
  return <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
    <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-semibold text-[#171717]">{booking.service || booking.event || "Service booking"}</h3><p className="text-sm text-slate-600">{booking.date || "Date not set"} · {booking.address || "Address not set"}</p></div><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">{booking.status}</span></div>
    <div className="mt-3 flex flex-wrap gap-2">{actions.map((action) => <button key={action} disabled={busy} onClick={() => void transition(action)} className="rounded-lg bg-[#171717] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{action === "REJECTED" ? "Decline & rematch" : action.replaceAll("_", " ")}</button>)}
      {["ACCEPTED", "ON_THE_WAY", "ARRIVED", "IN_PROGRESS"].includes(booking.status?.toUpperCase().replaceAll(" ", "_")) && <button onClick={() => void toggleLocation()} className="rounded-lg border border-orange-300 px-3 py-2 text-xs font-semibold text-[#171717]">{sharing ? "Stop location sharing" : "Share live location"}</button>}</div>
    {booking.pricingType === "INSPECTION" && (
      <div className="mt-4 rounded-xl border border-orange-200 bg-orange-50 p-4">
        <p className="text-sm font-bold text-[#171717]">Submit final quotation</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <input type="number" min="1" step="0.01" value={quoteAmount} onChange={(event) => setQuoteAmount(event.target.value)} placeholder="Total amount (₹)" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <textarea rows="3" value={quoteItems} onChange={(event) => setQuoteItems(event.target.value)} placeholder={"Work items, one per line"} className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:row-span-2" />
          <textarea rows="2" value={quoteNotes} onChange={(event) => setQuoteNotes(event.target.value)} placeholder="Notes for the customer" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <button type="button" disabled={busy || !quoteAmount} onClick={() => void submitQuote()} className="mt-3 rounded-lg bg-[#171717] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          Send quotation
        </button>
      </div>
    )}
  </article>;
}
