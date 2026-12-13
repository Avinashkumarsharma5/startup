import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { MapPin, Search, ShieldCheck, Briefcase, X } from "lucide-react";
import toast from "react-hot-toast";
import { requireSupabase } from "../lib/supabase";
import { getCurrentUser } from "../lib/supabaseAuth";
import { saveUserBooking } from "../lib/bookings";
import LocationSelector from "../components/locations/LocationSelector";
import { fetchActiveServiceCategories } from "../modules/services/services.api";
import { uploadBookingWorkPhotos } from "../modules/bookings/bookingService";
import { validateBookingCreation } from "../modules/bookings/bookingValidation";

function titleCase(value) {
  return String(value || "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function SearchPage() {
  const initialParams = new URLSearchParams(window.location.search);
  const initialQuery = initialParams.get("query") || "";
  const initialDistrict = initialParams.get("district") || "";
  const initialState = initialParams.get("state") || (initialDistrict ? "Jharkhand" : "");
  const [query, setQuery] = useState(initialQuery);
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchError, setSearchError] = useState("");
  const [selectedWorker, setSelectedWorker] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [workerTypes, setWorkerTypes] = useState([]);
  const [workPhotos, setWorkPhotos] = useState([]);
  const [searchLocation, setSearchLocation] = useState({
    state: initialState, district: initialDistrict, locationId: "", block: "", panchayat: "", village: "",
    latitude: null, longitude: null, maxDistanceKm: "50",
  });
  const [form, setForm] = useState({
    date: "", time: "", address: "", city: "Ranchi", state: "Jharkhand",
    pincode: "", district: "", locationId: "", block: "", panchayat: "", village: "", ward: "",
    latitude: null, longitude: null, problem: "", pricingType: "FIXED",
  });

  useEffect(() => {
    let active = true;
    fetchActiveServiceCategories()
      .then((rows) => { if (active) setWorkerTypes(rows); })
      .catch(() => { if (active) setWorkerTypes([]); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (searchLocation.state && !searchLocation.district) {
      setWorkers([]);
      setSearchError("");
      setLoading(false);
      return undefined;
    }

    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        setLoading(true);
        setSearchError("");
        const { data, error } = await requireSupabase().rpc("search_available_workers", {
          p_service_query: query.trim() || null,
          p_district: searchLocation.district || null,
          p_location_id: searchLocation.locationId || null,
          p_block: searchLocation.block.trim() || null,
          p_panchayat: searchLocation.panchayat.trim() || null,
          p_village: searchLocation.village.trim() || null,
          p_latitude: searchLocation.latitude,
          p_longitude: searchLocation.longitude,
          p_max_distance_km: Number(searchLocation.maxDistanceKm),
        });
        if (error) throw error;
        if (active) setWorkers(data || []);
      } catch (error) {
        console.error("Unable to load workers:", error);
        if (active) {
          setWorkers([]);
          setSearchError(error.message || "Verified workers could not be loaded.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, searchLocation, searchLocation.state, searchLocation.district]);

  const results = workers;

  const requestLocation = (onCoordinates) => {
    if (!navigator.geolocation) {
      setLocationError("This browser does not support location access.");
      return;
    }
    setLocationError("");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        onCoordinates(coords.latitude, coords.longitude);
        setLocating(false);
      },
      (error) => {
        setLocationError(error.message || "Location access was not available.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 },
    );
  };

  const openBooking = (worker) => {
    setSelectedWorker(worker);
    setForm((current) => ({
      ...current,
      city: worker.city || current.city,
      state: searchLocation.state || worker.state || current.state,
      pincode: worker.pincode || current.pincode,
      district: searchLocation.district || worker.district || current.district,
      locationId: searchLocation.locationId || current.locationId,
      block: searchLocation.block || worker.block || current.block,
      panchayat: searchLocation.panchayat || worker.panchayat || current.panchayat,
      village: searchLocation.village || worker.village || current.village,
      latitude: searchLocation.latitude,
      longitude: searchLocation.longitude,
    }));
  };

  const submitBooking = async (event) => {
    event.preventDefault();
    const validationError = validateBookingCreation({
      service: selectedWorker?.vendor_type,
      address: form.address,
      district: form.district,
      date: form.date,
      latitude: form.latitude,
      longitude: form.longitude,
    });
    if (validationError || !form.problem.trim()) {
      toast.error(validationError || "Describe the work required.");
      return;
    }
    setSubmitting(true);
    try {
      const user = await getCurrentUser();
      if (!user) throw new Error("Please sign in to create a booking.");
      const bookingId = await saveUserBooking({
        type: titleCase(selectedWorker.vendor_type),
        service: titleCase(selectedWorker.vendor_type),
        event: `${titleCase(selectedWorker.vendor_type)} service`,
        date: form.date,
        time: form.time,
        address: form.address,
        latitude: form.latitude,
        longitude: form.longitude,
        city: form.city,
        state: form.state,
        pincode: form.pincode,
        district: form.district,
        locationId: form.locationId,
        block: form.block,
        panchayat: form.panchayat,
        village: form.village,
        ward: form.ward,
        notes: form.problem,
        preferredWorkerId: selectedWorker.user_id,
        pricingType: form.pricingType,
        totalAmount: 0,
      });
      await uploadBookingWorkPhotos(bookingId, workPhotos);
      setWorkPhotos([]);
      setSelectedWorker(null);
      toast.success("Booking request submitted. An eligible provider may be assigned automatically; an admin can review or reassign it.");
    } catch (error) {
      console.error("Booking submission failed:", error);
      toast.error(error.message || "Booking could not be submitted.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>Search Local Services | Sanskaraa</title>
        <meta name="description" content="Search approved local workers and professionals across Jharkhand." />
      </Helmet>
      <main className="min-h-screen bg-[#FFF2F2] px-4 pb-24 pt-24 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <div className="rounded-3xl bg-gradient-to-r from-orange-600 to-amber-500 p-6 text-white shadow-lg sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-orange-100">Verified local services</p>
          <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Find a trusted service provider</h1>
          <div className="mt-5 flex items-center rounded-2xl bg-white px-4 py-3 shadow-sm">
            <Search className="mr-3 h-5 w-5 text-orange-600" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search electrician, plumber, painter..."
              className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
            />
          </div>
        </div>

        <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
          {["", ...workerTypes].map((category) => {
            const type = typeof category === "string" ? category : category.slug;
            const label = typeof category === "string" ? titleCase(category) : category.name;
            return (
            <button
              key={type || "all"}
              type="button"
              onClick={() => setQuery(type)}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold ${query === type || (!query && !type) ? "border-orange-500 bg-orange-500 text-white" : "border-orange-200 bg-white text-slate-700"}`}
            >
              {type ? label : "All Services"}
            </button>
            );
          })}
        </div>

        <section className="mt-4 rounded-2xl border border-orange-100 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-800">Choose your service location</h2>
              <p className="mt-1 text-xs text-slate-500">District and locality filters are matched against provider service areas.</p>
            </div>
            <button
              type="button"
              onClick={() => requestLocation((latitude, longitude) => setSearchLocation((current) => ({ ...current, latitude, longitude })))}
              disabled={locating}
              className="rounded-lg border border-orange-200 px-3 py-2 text-sm font-semibold text-[#171717] disabled:opacity-60"
            >
              {locating ? "Getting location..." : searchLocation.latitude == null ? "Use my location" : "Update my location"}
            </button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <LocationSelector
              state={searchLocation.state}
              district={searchLocation.district}
              locationId={searchLocation.locationId}
              block={searchLocation.block}
              panchayat={searchLocation.panchayat}
              village={searchLocation.village}
              includeLocality
              onChange={({ state, district, locationId, block, panchayat, village }) => setSearchLocation((current) => ({
                ...current, state, district, locationId, block, panchayat, village,
              }))}
            />
            <label className="text-xs font-semibold text-slate-600">
              Max search distance
              <select value={searchLocation.maxDistanceKm} onChange={(event) => setSearchLocation((current) => ({ ...current, maxDistanceKm: event.target.value }))} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm">
                {[5, 10, 25, 50, 100].map((distance) => <option key={distance} value={distance}>{distance} km</option>)}
              </select>
            </label>
          </div>
          {searchLocation.latitude != null && <p className="mt-2 text-xs text-emerald-700">Nearby search is active. Results must be inside the provider's declared service radius and your selected distance.</p>}
          {locationError && <p role="status" className="mt-2 text-xs text-amber-800">{locationError}</p>}
        </section>

        {searchError && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Worker search is temporarily unavailable: {searchError}</p>}

        {searchLocation.state && !searchLocation.district ? (
          <div className="mt-10 rounded-2xl border border-dashed border-orange-200 bg-white p-8 text-center">
            <p className="font-semibold text-slate-800">Choose a district to search in {searchLocation.state}</p>
            <p className="mt-2 text-sm text-slate-500">A state-only filter is not supported by the current worker-search RPC.</p>
          </div>
        ) : loading ? (
          <p className="mt-10 text-center text-sm text-slate-500">Loading verified workers...</p>
        ) : results.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-orange-200 bg-white p-8 text-center">
            <p className="font-semibold text-slate-800">No available workers found</p>
            <p className="mt-2 text-sm text-slate-500">Try another service or broaden your location filters.</p>
          </div>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {results.map((worker) => (
              <article key={worker.user_id} className="rounded-2xl border border-orange-100 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-bold text-[#171717]">{worker.business_name || "Verified Worker"}</h2>
                    <p className="mt-1 flex items-center gap-1 text-sm text-slate-600">
                      <Briefcase className="h-4 w-4 text-orange-500" />
                      {titleCase(worker.vendor_type)}
                      {worker.account_type === "CONTRACTOR" ? " · Team Contractor" : " · Individual"}
                    </p>
                  </div>
                  <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-700">
                    <ShieldCheck className="h-3 w-3" /> Verified
                  </span>
                </div>
                <p className="mt-4 line-clamp-2 text-sm text-slate-600">{worker.description || "Skilled local service provider."}</p>
                <p className="mt-3 flex items-center gap-1 text-sm text-slate-500">
                  <MapPin className="h-4 w-4" />
                  {[worker.village, worker.panchayat, worker.block, worker.district, worker.service_area, worker.city, worker.state].filter(Boolean).join(", ") || "Service area not set"}
                </p>
                {worker.distance_km != null && <p className="mt-2 text-xs font-semibold text-emerald-700">{Number(worker.distance_km).toFixed(1)} km away · inside provider service radius</p>}
                {worker.account_type === "CONTRACTOR" && (
                  <p className="mt-2 text-xs font-semibold text-slate-600">Team size: {worker.team_size || 1}</p>
                )}
                <button type="button" onClick={() => openBooking(worker)} className="mt-5 w-full rounded-xl bg-[#171717] px-4 py-3 text-sm font-bold text-white">
                  Request booking
                </button>
              </article>
            ))}
          </div>
        )}
      </div>

      {selectedWorker && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" onMouseDown={() => setSelectedWorker(null)}>
          <form onSubmit={submitBooking} onMouseDown={(event) => event.stopPropagation()} className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-orange-600">Booking request</p>
                <h2 className="mt-1 text-xl font-bold text-[#171717]">{selectedWorker.business_name}</h2>
              </div>
              <div className="mt-3 rounded-xl bg-orange-50 p-3 text-xs text-slate-600">
                {form.latitude != null ? "Your approved location coordinates will be used to check provider coverage for this booking." : "You can optionally share your location to match provider travel coverage more accurately."}
                {form.latitude == null && <button type="button" onClick={() => requestLocation((latitude, longitude) => setForm((current) => ({ ...current, latitude, longitude })))} className="ml-2 font-bold text-[#171717]">Use my location</button>}
              </div>
              <button type="button" onClick={() => setSelectedWorker(null)} className="rounded-full p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-slate-700">Preferred date<input required type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
              <label className="text-sm font-semibold text-slate-700">Preferred time<input type="time" value={form.time} onChange={(event) => setForm({ ...form, time: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
            </div>
            <label className="mt-4 block text-sm font-semibold text-slate-700">Work details<textarea required rows="3" value={form.problem} onChange={(event) => setForm({ ...form, problem: event.target.value })} placeholder="Describe the problem or project..." className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
            <label className="mt-4 block text-sm font-semibold text-slate-700">Work photos <span className="font-normal text-slate-500">(optional, up to 5)</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => setWorkPhotos(Array.from(event.target.files || []).slice(0, 5))} className="mt-2 block w-full text-sm" />
            </label>
            <label className="mt-4 block text-sm font-semibold text-slate-700">Full address<textarea required rows="2" value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <input value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} placeholder="City" className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
              <input value={form.state} onChange={(event) => setForm({ ...form, state: event.target.value })} placeholder="State" className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
              <input value={form.pincode} onChange={(event) => setForm({ ...form, pincode: event.target.value })} placeholder="PIN code" className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
              <input value={form.ward} onChange={(event) => setForm({ ...form, ward: event.target.value })} placeholder="Ward" className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" />
            </div>
            <fieldset className="mt-4">
              <legend className="text-sm font-semibold text-slate-700">Pricing</legend>
              <div className="mt-2 grid grid-cols-2 gap-3">
                {["FIXED", "INSPECTION"].map((type) => (
                  <button key={type} type="button" onClick={() => setForm({ ...form, pricingType: type })} className={`rounded-xl border px-3 py-3 text-sm font-semibold ${form.pricingType === type ? "border-orange-500 bg-orange-50 text-orange-700" : "border-slate-200 text-slate-600"}`}>
                    {type === "FIXED" ? "Fixed service" : "Inspection / quotation"}
                  </button>
                ))}
              </div>
            </fieldset>
            <button type="submit" disabled={submitting} className="mt-6 w-full rounded-xl bg-[#171717] px-4 py-3 font-bold text-white disabled:opacity-60">
              {submitting ? "Submitting..." : "Submit booking request"}
            </button>
          </form>
        </div>
      )}
      </main>
    </>
  );
}
