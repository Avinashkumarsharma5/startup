import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import DashboardLayout, { EmptyState, StatCard } from "../../components/dashboard/DashboardLayout";
import { fetchProviderBookings } from "../../lib/bookings";
import { getCurrentUser } from "../../lib/supabaseAuth";
import { requireSupabase } from "../../lib/supabase";

export default function WorkerDashboard() {
  const [stats, setStats] = useState({});
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      const user = await getCurrentUser();
      if (!user) throw new Error("Sign in to view the worker dashboard.");
      const [statsResult, rows] = await Promise.all([requireSupabase().rpc("role_dashboard_stats"), fetchProviderBookings(user.id)]);
      if (statsResult.error) throw statsResult.error;
      if (active) { setStats(statsResult.data || {}); setBookings(rows); }
    }).catch((error) => toast.error(error.message || "Worker dashboard could not be loaded."))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <DashboardLayout title="Worker overview" role="Worker" links={[
      { label: "Overview", path: "/dashboard/worker" },
      { label: "Booking requests", path: "/vendor/dashboard" },
      { label: "Profile & availability", path: "/service-provider/profile" },
      { label: "Earnings placeholder", path: "/dashboard/worker#earnings" },
    ]}>
      {loading ? <p className="text-sm text-slate-500">Loading dashboard...</p> : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total jobs" value={stats.totalJobs || 0} />
            <StatCard label="New requests" value={stats.newRequests || 0} tone="blue" />
            <StatCard label="Active jobs" value={stats.activeJobs || 0} tone="amber" />
            <StatCard label="Completed" value={stats.completedJobs || 0} tone="green" />
          </div>
          <section className="mt-6 rounded-2xl border border-orange-100 bg-white p-5">
            <div className="flex items-center justify-between"><h2 className="font-black">Assigned bookings</h2><Link to="/vendor/dashboard" className="text-sm font-bold text-orange-700">Manage jobs</Link></div>
            {bookings.length ? <div className="mt-4 grid gap-3 md:grid-cols-2">{bookings.slice(0, 6).map((booking) => <article key={booking.id} className="rounded-xl border border-slate-100 p-4"><p className="font-bold">{booking.service || booking.event}</p><p className="mt-1 text-sm text-slate-500">{booking.status} · {booking.date || "Date not set"}</p></article>)}</div> : <div className="mt-4"><EmptyState title="No assigned jobs" description="New eligible assignments will appear here." /></div>}
          </section>
          <section id="earnings" className="mt-6 rounded-2xl border border-orange-100 bg-orange-50 p-5 text-sm text-orange-900">
            Payment and earnings integration will be available after Phase 6.
          </section>
        </>
      )}
    </DashboardLayout>
  );
}
