import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate } from "react-router-dom";
import { Calendar, MapPin, Search, ShieldCheck, UserRound } from "lucide-react";
import toast from "react-hot-toast";
import { requireSupabase } from "../lib/supabase";
import { getCurrentUser } from "../lib/supabaseAuth";
import { saveUserBooking } from "../lib/bookings";
import LocationSelector from "../components/locations/LocationSelector";

export default function PanditBooking() {
  const navigate = useNavigate();
  const [pandits, setPandits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    date: "", time: "", address: "", city: "", state: "Jharkhand", pincode: "",
    district: "", locationId: "", block: "", panchayat: "", village: "", ward: "", ritual: "",
  });

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const { data, error } = await requireSupabase()
          .from("vendor_profiles")
          .select("user_id,business_name,vendor_type,description,phone,address,city,state,pincode,district,block,panchayat,village,ward,service_area,is_available")
          .eq("vendor_type", "pandit")
          .eq("verification_status", "APPROVED")
          .eq("is_available", true)
          .order("business_name");
        if (error) throw error;
        if (active) setPandits(data || []);
      } catch (error) {
        console.error("Could not load approved Pandit Ji profiles:", error);
        toast.error(error.message || "Pandit Ji profiles could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, []);

  const visible = pandits.filter((pandit) => {
    const text = `${pandit.business_name || ""} ${pandit.description || ""} ${pandit.city || ""} ${pandit.district || ""}`.toLowerCase();
    return text.includes(query.trim().toLowerCase());
  });

  const submit = async (event) => {
    event.preventDefault();
    if (!form.address.trim() || !form.date || !form.ritual.trim() || !form.district.trim()) {
      toast.error("Add the ritual, date, district and full address.");
      return;
    }
    setSubmitting(true);
    try {
      const user = await getCurrentUser();
      if (!user) throw new Error("Please sign in to request Pandit Ji.");
      await saveUserBooking({
        type: "Pandit Ji",
        service: "Pandit Ji",
        event: form.ritual,
        date: form.date,
        time: form.time,
        address: form.address,
        city: form.city,
        state: form.state,
        pincode: form.pincode,
        district: form.district,
        locationId: form.locationId,
        block: form.block,
        panchayat: form.panchayat,
        village: form.village,
        ward: form.ward,
        problem: form.ritual,
        preferredWorkerId: selected.user_id,
        pricingType: "INSPECTION",
        totalAmount: 0,
      });
      setSelected(null);
      toast.success("Pandit Ji booking request submitted for admin approval.");
      navigate("/bookingspage");
    } catch (error) {
      console.error("Pandit Ji booking failed:", error);
      toast.error(error.message || "Booking could not be submitted.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>Book Pandit Ji | Sanskaraa</title>
        <meta name="description" content="Find approved Pandit Ji profiles and submit a local puja or ritual booking request." />
      </Helmet>
      <main className="min-h-screen bg-[#FFF2F2] px-4 pb-24 pt-24 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <div className="rounded-3xl bg-gradient-to-r from-[#171717] to-[#C27A36] p-6 text-white shadow-lg sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-100">Verified religious services</p>
          <h1 className="mt-2 text-3xl font-bold">Book Pandit Ji</h1>
          <p className="mt-3 max-w-2xl text-sm text-orange-50">Choose an approved Pandit Ji and submit your ritual, date and location for admin matching.</p>
          <label className="mt-5 flex items-center rounded-2xl bg-white px-4 py-3 shadow-sm">
            <Search className="mr-3 h-5 w-5 text-orange-600" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name or district" className="w-full bg-transparent text-sm text-slate-900 outline-none" />
          </label>
        </div>

        {loading ? (
          <p className="mt-10 text-center text-sm text-slate-500">Loading verified Pandit Ji profiles...</p>
        ) : visible.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-orange-200 bg-white p-8 text-center">
            <p className="font-bold text-slate-800">No available verified Pandit Ji found</p>
            <p className="mt-2 text-sm text-slate-500">No approved profile is currently available in this search.</p>
          </div>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {visible.map((pandit) => (
              <article key={pandit.user_id} className="rounded-2xl border border-orange-100 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-orange-100 text-orange-700"><UserRound className="h-6 w-6" /></div>
                    <div>
                      <h2 className="font-bold text-[#171717]">{pandit.business_name}</h2>
                      <p className="text-xs text-slate-500">Verified Pandit Ji</p>
                    </div>
                  </div>
                  <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-700"><ShieldCheck className="h-3 w-3" /> Verified</span>
                </div>
                <p className="mt-4 text-sm text-slate-600">{pandit.description || "Approved local Pandit Ji profile."}</p>
                <p className="mt-3 flex items-center gap-1 text-sm text-slate-500"><MapPin className="h-4 w-4" /> {[pandit.service_area, pandit.city, pandit.district].filter(Boolean).join(", ") || "Service area not set"}</p>
                <button type="button" onClick={() => setSelected(pandit)} className="mt-5 w-full rounded-xl bg-[#171717] px-4 py-3 text-sm font-bold text-white">Request booking</button>
              </article>
            ))}
          </div>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
          <form onSubmit={submit} className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
            <div className="flex items-start justify-between">
              <div><p className="text-xs font-bold uppercase tracking-[0.15em] text-orange-700">Booking request</p><h2 className="mt-1 text-xl font-bold text-[#171717]">{selected.business_name}</h2></div>
              <button type="button" onClick={() => setSelected(null)} className="text-slate-500">Close</button>
            </div>
            <label className="mt-5 block text-sm font-semibold text-slate-700">Ritual / puja<input required value={form.ritual} onChange={(event) => setForm({ ...form, ritual: event.target.value })} placeholder="Griha Pravesh, Vivah, Satyanarayan, etc." className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold text-slate-700">Preferred date<input required type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
              <label className="text-sm font-semibold text-slate-700">Preferred time<input type="time" value={form.time} onChange={(event) => setForm({ ...form, time: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
            </div>
            <textarea required rows="2" value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} placeholder="Full address" className="mt-4 w-full rounded-xl border border-slate-200 px-3 py-2.5" />
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <input value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} placeholder="City" className="rounded-xl border border-slate-200 px-3 py-2.5" />
              <LocationSelector
                state={form.state}
                district={form.district}
                locationId={form.locationId}
                block={form.block}
                panchayat={form.panchayat}
                village={form.village}
                includeLocality
                required
                onChange={({ state, district, locationId, block, panchayat, village }) => setForm((current) => ({
                  ...current, state, district, locationId, block, panchayat, village,
                }))}
              />
              <input value={form.pincode} onChange={(event) => setForm({ ...form, pincode: event.target.value })} placeholder="PIN code" className="rounded-xl border border-slate-200 px-3 py-2.5" />
            </div>
            <button type="submit" disabled={submitting} className="mt-5 w-full rounded-xl bg-[#171717] px-4 py-3 font-bold text-white disabled:opacity-60">{submitting ? "Submitting..." : "Submit request"}</button>
          </form>
        </div>
      )}
      </main>
    </>
  );
}
