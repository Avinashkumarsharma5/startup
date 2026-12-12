import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";
import DashboardLayout, { StatCard } from "../../components/dashboard/DashboardLayout";
import { requireSupabase } from "../../lib/supabase";

export default function FinanceDashboard() {
  const [summary, setSummary] = useState({});
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    requireSupabase().rpc("finance_dashboard_summary")
      .then(({ data, error }) => {
        if (error) throw error;
        if (active) setSummary(data || {});
      })
      .catch((error) => toast.error(error.message || "Finance dashboard could not be loaded."))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <DashboardLayout title="Finance overview" role="Finance" links={[
      { label: "Overview", path: "/dashboard/finance" },
      { label: "Payments", path: "/dashboard/finance#payments" },
      { label: "Payouts", path: "/dashboard/finance#payouts" },
    ]}>
      {loading ? <p className="text-sm text-slate-500">Loading finance data...</p> : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Payment records" value={summary.paymentCount || 0} />
            <StatCard label="Pending payments" value={summary.pendingPaymentCount || 0} tone="amber" />
            <StatCard label="Paid records" value={summary.paidPaymentCount || 0} tone="green" />
            <StatCard label="Refund records" value={summary.refundedPaymentCount || 0} tone="red" />
          </div>
          <section id="payouts" className="mt-6 grid gap-4 md:grid-cols-2">
            <article className="rounded-2xl border border-orange-100 bg-white p-5"><p className="text-sm text-slate-500">Payout records</p><p className="mt-2 text-3xl font-black">{summary.payoutCount || 0}</p></article>
            <article className="rounded-2xl border border-orange-100 bg-white p-5"><p className="text-sm text-slate-500">Pending payouts</p><p className="mt-2 text-3xl font-black">{summary.pendingPayoutCount || 0}</p></article>
          </section>
          <p id="payments" className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
            Detailed gateway reconciliation is pending Phase 6 payment integration. This view uses only actual database records.
          </p>
        </>
      )}
    </DashboardLayout>
  );
}
