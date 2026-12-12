import React from "react";
import DashboardLayout, { EmptyState } from "../../components/dashboard/DashboardLayout";
import { Link } from "react-router-dom";

export default function PanditDashboard() {
  return (
    <DashboardLayout title="Pandit Ji overview" role="Pandit Ji" links={[
      { label: "Overview", path: "/dashboard/pandit" },
      { label: "Puja bookings", path: "/pandit-booking" },
      { label: "Booking requests", path: "/vendor/dashboard" },
      { label: "Profile & availability", path: "/service-provider/profile" },
    ]}>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-orange-100 bg-white p-5"><h2 className="font-black">Puja bookings</h2><p className="mt-2 text-sm text-slate-500">Existing Pandit Ji booking and assignment workflows remain active.</p><Link to="/pandit-booking" className="mt-4 inline-flex rounded-xl bg-[#7A1A1A] px-4 py-2 text-sm font-bold text-white">Open Pandit Ji page</Link></section>
        <section className="rounded-2xl border border-orange-100 bg-white p-5"><h2 className="font-black">Provider tools</h2><Link to="/vendor/dashboard" className="mt-3 inline-block text-sm font-bold text-orange-700">Manage assigned puja requests</Link></section>
      </div>
      <div className="mt-6"><EmptyState title="Live puja metrics require role-filtered provider data" description="The existing provider booking list remains the source of truth." /></div>
    </DashboardLayout>
  );
}
