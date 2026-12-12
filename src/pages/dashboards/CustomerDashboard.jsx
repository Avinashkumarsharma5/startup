import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import DashboardLayout, { EmptyState, StatCard } from "../../components/dashboard/DashboardLayout";
import { fetchUserBookings } from "../../lib/bookings";
import { getCurrentUser } from "../../lib/supabaseAuth";
import { requireSupabase } from "../../lib/supabase";

export default function CustomerDashboard() {
  const [stats, setStats] = useState({});
  const [bookings, setBookings] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      const user = await getCurrentUser();
      if (!user) throw new Error("Sign in to view the customer dashboard.");
      const [dashboardResult, bookingRows, addressResult] = await Promise.all([
        requireSupabase().rpc("role_dashboard_stats"),
        fetchUserBookings(user.id),
        requireSupabase().from("user_addresses").select("id,label,line1,postal_code,is_default").eq("user_id", user.id).order("is_default", { ascending: false }).order("created_at", { ascending: false }),
      ]);
      if (dashboardResult.error) throw dashboardResult.error;
      if (addressResult.error) throw addressResult.error;
      if (active) {
        setStats(dashboardResult.data || {});
        setBookings(bookingRows);
        setAddresses(addressResult.data || []);
      }
    }).catch((error) => toast.error(error.message || "Customer dashboard could not be loaded."))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <DashboardLayout title="Customer overview" role="Customer" links={[
      { label: "Overview", path: "/dashboard/customer" },
      { label: "My bookings", path: "/bookingspage" },
      { label: "Search services", path: "/search" },
      { label: "Saved addresses", path: "/dashboard/customer#addresses" },
      { label: "Profile", path: "/userprofile" },
      { label: "Support", path: "/contact" },
    ]}>
      {loading ? <p className="text-sm text-slate-500">Loading dashboard...</p> : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total bookings" value={stats.totalBookings || 0} />
            <StatCard label="Active bookings" value={stats.activeBookings || 0} tone="blue" />
            <StatCard label="Completed" value={stats.completedBookings || 0} tone="green" />
            <StatCard label="Pending quotations" value={stats.pendingQuotations || 0} tone="red" />
          </div>
          <section className="mt-6 rounded-2xl border border-orange-100 bg-white p-5">
            <div className="flex items-center justify-between"><h2 className="font-black text-slate-900">Recent bookings</h2><Link to="/bookingspage" className="text-sm font-bold text-orange-700">View all</Link></div>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {bookings.length ? bookings.slice(0, 4).map((booking) => <article key={booking.id} className="rounded-xl border border-slate-100 p-4"><p className="font-bold text-slate-800">{booking.service || booking.event}</p><p className="mt-1 text-sm text-slate-500">{booking.status} · {booking.date || "Date not set"}</p></article>) : <EmptyState title="No bookings yet" description="Search for an approved local professional to begin." />}
            </div>
          </section>
          <section id="addresses" className="mt-6 rounded-2xl border border-orange-100 bg-white p-5">
            <h2 className="font-black text-slate-900">Saved addresses</h2>
            {addresses.length ? <div className="mt-4 grid gap-3 sm:grid-cols-2">{addresses.map((address) => <article key={address.id} className="rounded-xl border border-slate-100 p-4"><p className="font-bold">{address.label}{address.is_default ? " · Default" : ""}</p><p className="mt-1 text-sm text-slate-500">{address.line1}{address.postal_code ? ` · ${address.postal_code}` : ""}</p></article>)}</div> : <p className="mt-3 text-sm text-slate-500">No saved addresses. Add an address from the profile booking flow.</p>}
          </section>
        </>
      )}
    </DashboardLayout>
  );
}
