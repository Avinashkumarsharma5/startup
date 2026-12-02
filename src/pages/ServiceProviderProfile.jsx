import React, { useEffect, useRef, useState } from "react";
import { Briefcase, CheckCircle, MapPin, Mail, Phone, ShieldCheck, User } from "lucide-react";
import { requireSupabase } from "../lib/supabase";
import { getCurrentUser } from "../lib/supabaseAuth";
import { subscribeToProviderBookings, submitBookingQuotation, updateUserBooking } from "../lib/bookings";
import { startProviderLocationSharing } from "../lib/liveLocations";

export default function ServiceProviderProfile() {
  const [vendorData, setVendorData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState([]);
  const [errorMessage, setErrorMessage] = useState("");
  const [availabilitySaving, setAvailabilitySaving] = useState(false);
  const [teamSaving, setTeamSaving] = useState(false);
  const [teamSize, setTeamSize] = useState("1");
  const [teamMembers, setTeamMembers] = useState("");
  const [payouts, setPayouts] = useState([]);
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
        setVendorData(data ? {
          ...data, uid: user.id, name: data.business_name, vendorType: data.vendor_type,
          location: [data.city, data.state].filter(Boolean).join(", "), email: data.email || user.email,
        } : null);
        if (data) {
          setTeamSize(String(data.team_size || 1));
          setTeamMembers(Array.isArray(data.team_members) ? data.team_members.join(", ") : "");
        }
        const { data: payoutRows, error: payoutError } = await requireSupabase()
          .from("payout_ledger")
          .select("id,booking_id,gross_amount,platform_commission,provider_payout,status,paid_at,created_at")
          .eq("provider_id", user.id)
          .order("created_at", { ascending: false })
          .limit(50);
        if (payoutError) throw payoutError;
        setPayouts(payoutRows || []);
      } catch (error) {
        console.error("Unable to load vendor profile:", error);
        setVendorData(null);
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
          <h1 className="text-2xl font-bold text-[#7A1A1A]">Vendor dashboard unavailable</h1>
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
      const { error } = await requireSupabase()
        .from("vendor_profiles")
        .update({ is_available: nextAvailable, updated_at: new Date().toISOString() })
        .eq("user_id", vendorData.uid);
      if (error) throw error;
      setVendorData((current) => ({ ...current, is_available: nextAvailable }));
    } catch (error) {
      console.error("Availability update failed:", error);
      setErrorMessage(error.message || "Availability could not be updated.");
    } finally {
      setAvailabilitySaving(false);
    }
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
                <h1 className="text-2xl font-bold text-[#7A1A1A]">{vendorData.name || "Vendor"}</h1>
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
                <h2 className="mb-3 text-lg font-semibold text-[#7A1A1A]">Business info</h2>
                <div className="space-y-3 text-sm text-slate-600">
                  <div className="flex items-center gap-2"><Mail className="h-4 w-4 text-orange-500" /> {vendorData.email || "No email available"}</div>
                  <div className="flex items-center gap-2"><Phone className="h-4 w-4 text-orange-500" /> {vendorData.phone || "No phone available"}</div>
                  <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-orange-500" /> {vendorData.location || "Location not set"}</div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <h2 className="mb-3 text-lg font-semibold text-[#7A1A1A]">Service details</h2>
                <p className="text-sm text-slate-600">{serviceList}</p>
              </div>
            </div>

            <div className="mt-8 rounded-2xl border border-dashed border-orange-200 bg-orange-50 p-5 text-center">
              <div className="flex flex-col items-center justify-between gap-3 sm:flex-row sm:text-left">
                <div>
                  <p className="text-sm font-semibold text-slate-800">Job availability</p>
                  <p className="mt-1 text-sm text-slate-600">
                    {vendorData.is_available === false ? "You are currently not receiving new matches." : "You are available to receive new job matches."}
                  </p>
                </div>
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
                <h2 className="text-lg font-semibold text-[#7A1A1A]">Contractor team</h2>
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
                <button type="button" disabled={teamSaving} onClick={() => void saveTeamDetails()} className="mt-4 rounded-lg bg-[#800000] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                  {teamSaving ? "Saving..." : "Save team details"}
                </button>
              </section>
            )}
            <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-semibold text-[#7A1A1A]">Earnings & payout ledger</h2>
              {payouts.length === 0 ? (
                <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">No completed online payments yet.</p>
              ) : (
                <div className="mt-3 space-y-2">
                  {payouts.map((payout) => (
                    <div key={payout.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
                      <div>
                        <p className="text-sm font-bold text-slate-800">₹{Number(payout.provider_payout).toLocaleString("en-IN")}</p>
                        <p className="text-xs text-slate-500">Gross ₹{Number(payout.gross_amount).toLocaleString("en-IN")} · Commission ₹{Number(payout.platform_commission).toLocaleString("en-IN")}</p>
                      </div>
                      <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">{payout.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
            <section className="mt-8">
              <h2 className="mb-3 text-lg font-semibold text-[#7A1A1A]">Assigned bookings</h2>
              {errorMessage && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{errorMessage}</p>}
              {bookings.length === 0 ? <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">No bookings are assigned to you yet.</p> : <div className="space-y-3">
                {bookings.map((booking) => <ProviderBookingCard key={booking.id} booking={booking} onError={setErrorMessage} />)}
              </div>}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProviderBookingCard({ booking, onError }) {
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
      await updateUserBooking(booking.id, { booking_status: next });
      onError("");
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
    <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-semibold text-[#7A1A1A]">{booking.service || booking.event || "Service booking"}</h3><p className="text-sm text-slate-600">{booking.date || "Date not set"} · {booking.address || "Address not set"}</p></div><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">{booking.status}</span></div>
    <div className="mt-3 flex flex-wrap gap-2">{actions.map((action) => <button key={action} disabled={busy} onClick={() => void transition(action)} className="rounded-lg bg-[#800000] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{action.replaceAll("_", " ")}</button>)}
      {["ACCEPTED", "ON_THE_WAY", "ARRIVED", "IN_PROGRESS"].includes(booking.status?.toUpperCase().replaceAll(" ", "_")) && <button onClick={() => void toggleLocation()} className="rounded-lg border border-orange-300 px-3 py-2 text-xs font-semibold text-[#800000]">{sharing ? "Stop location sharing" : "Share live location"}</button>}</div>
    {booking.pricingType === "INSPECTION" && (
      <div className="mt-4 rounded-xl border border-orange-200 bg-orange-50 p-4">
        <p className="text-sm font-bold text-[#7A1A1A]">Submit final quotation</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <input type="number" min="1" step="0.01" value={quoteAmount} onChange={(event) => setQuoteAmount(event.target.value)} placeholder="Total amount (₹)" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <textarea rows="3" value={quoteItems} onChange={(event) => setQuoteItems(event.target.value)} placeholder={"Work items, one per line"} className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:row-span-2" />
          <textarea rows="2" value={quoteNotes} onChange={(event) => setQuoteNotes(event.target.value)} placeholder="Notes for the customer" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <button type="button" disabled={busy || !quoteAmount} onClick={() => void submitQuote()} className="mt-3 rounded-lg bg-[#800000] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          Send quotation
        </button>
      </div>
    )}
  </article>;
}
