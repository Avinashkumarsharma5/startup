import React, { useCallback, useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { RefreshCw } from "lucide-react";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";
import { requireSupabase } from "../lib/supabase";

function localDateParam(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function money(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

const initialEnd = new Date();
const initialStart = new Date(initialEnd);
initialStart.setDate(initialStart.getDate() - 29);

export default function AdminAnalytics() {
  const [from, setFrom] = useState(localDateParam(initialStart));
  const [to, setTo] = useState(localDateParam(initialEnd));
  const [period, setPeriod] = useState("dailySales");
  const [analytics, setAnalytics] = useState(null);
  const [payoutRequests, setPayoutRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingId, setSavingId] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const client = requireSupabase();
      const [analyticsResult, payoutResult] = await Promise.all([
        client.rpc("admin_financial_analytics", { p_from: from, p_to: to }),
        client.rpc("admin_list_payout_requests"),
      ]);
      if (analyticsResult.error) throw analyticsResult.error;
      if (payoutResult.error) throw payoutResult.error;
      setAnalytics(analyticsResult.data);
      setPayoutRequests(payoutResult.data || []);
    } catch (loadError) {
      console.error("Unable to load financial analytics:", loadError);
      setError(loadError.message || "Financial analytics could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const updatePayout = async (event, request) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const status = String(form.get("status") || "");
    const externalReference = String(form.get("external_reference") || "").trim();
    const operationsNote = String(form.get("operations_note") || "").trim();
    if (status === "PAID" && !externalReference) {
      toast.error("Add the external settlement reference before recording a payout as paid.");
      return;
    }
    setSavingId(request.id);
    try {
      const { error: updateError } = await requireSupabase().rpc("admin_update_payout_request", {
        p_request_id: request.id,
        p_status: status,
        p_external_reference: externalReference || null,
        p_operations_note: operationsNote || null,
      });
      if (updateError) throw updateError;
      toast.success("Payout request status updated.");
      await loadData();
    } catch (updateError) {
      console.error("Payout request update failed:", updateError);
      toast.error(updateError.message || "Payout request could not be updated.");
    } finally {
      setSavingId("");
    }
  };

  const sales = analytics?.[period] || [];
  const metrics = [
    ["Gross merchandise value", analytics?.grossMerchandiseValue],
    ["Net payment volume", analytics?.netPaymentVolume],
    ["Platform revenue (commission ledger)", analytics?.platformRevenue],
    ["Recorded refunds", analytics?.refunds],
    ["Platform commission", analytics?.platformCommission],
    ["Pending payments", analytics?.pendingPayments],
    ["Vendor payouts paid", analytics?.vendorPayoutsPaid],
    ["Vendor payouts pending", analytics?.vendorPayoutsPending],
    ["Booking conversion", `${Number(analytics?.bookingConversionRate || 0).toFixed(2)}%`],
    ["Cancellation rate", `${Number(analytics?.cancellationRate || 0).toFixed(2)}%`],
  ];

  return (
    <main className="min-h-screen bg-[#FFF9F2] px-4 py-8 text-slate-800 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C9A24D]">Operations finance</p>
            <h1 className="mt-1 text-3xl font-bold text-[#7A1A1A]">Business analytics</h1>
            <p className="mt-2 text-sm text-slate-600">All financial totals are derived from recorded payment and payout ledger entries.</p>
          </div>
          <button type="button" onClick={() => void loadData()} disabled={loading} className="flex items-center gap-2 rounded-lg border border-orange-200 bg-white px-4 py-2 text-sm font-semibold text-[#7A1A1A] disabled:opacity-50">
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
          <nav className="flex gap-2 text-sm font-semibold">
            <Link to="/admin/dashboard" className="rounded-lg bg-white px-3 py-2 text-[#7A1A1A]">Dashboard</Link>
            <Link to="/admin/bookings" className="rounded-lg bg-white px-3 py-2 text-[#7A1A1A]">Booking queue</Link>
          </nav>
        </header>

        <section className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-orange-100 bg-white p-4">
          <label className="text-sm font-medium">From<input type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2" /></label>
          <label className="text-sm font-medium">To<input type="date" value={to} min={from} max={localDateParam(new Date())} onChange={(event) => setTo(event.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2" /></label>
          <p className="text-xs text-slate-500">Choose up to 731 days. Sales charts also show rolling daily, weekly and monthly periods.</p>
        </section>

        {error && <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</div>}
        {loading && !analytics ? <p className="mt-8 text-slate-600">Loading finance data...</p> : analytics && (
          <>
            <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {metrics.map(([label, value]) => (
                <article key={label} className="rounded-2xl border border-orange-100 bg-white p-4">
                  <p className="text-sm text-slate-500">{label}</p>
                  <p className="mt-2 text-2xl font-bold text-[#7A1A1A]">{typeof value === "string" && value.endsWith("%") ? value : money(value)}</p>
                </article>
              ))}
              <article className="rounded-2xl border border-orange-100 bg-white p-4">
                <p className="text-sm text-slate-500">Pending payment count</p>
                <p className="mt-2 text-2xl font-bold text-[#7A1A1A]">{Number(analytics.pendingPaymentCount || 0).toLocaleString("en-IN")}</p>
              </article>
            </section>

            <section className="mt-6 rounded-2xl border border-orange-100 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-bold text-[#7A1A1A]">Sales</h2>
                <div className="flex gap-2">
                  {[["dailySales", "Daily"], ["weeklySales", "Weekly"], ["monthlySales", "Monthly"]].map(([value, label]) => (
                    <button key={value} type="button" onClick={() => setPeriod(value)} className={`rounded-lg px-3 py-2 text-sm font-semibold ${period === value ? "bg-[#7A1A1A] text-white" : "bg-orange-50 text-[#7A1A1A]"}`}>{label}</button>
                  ))}
                </div>
              </div>
              <div className="mt-5 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sales} margin={{ top: 8, right: 12, left: 8, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="period" tickFormatter={(value) => new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })} />
                    <YAxis tickFormatter={(value) => `₹${Number(value).toLocaleString("en-IN")}`} />
                    <Tooltip formatter={(value) => money(value)} labelFormatter={(value) => new Date(value).toLocaleDateString("en-IN")} />
                    <Bar dataKey="amount" fill="#9A3412" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <div className="mt-6 grid gap-6 xl:grid-cols-2">
              <section className="rounded-2xl border border-orange-100 bg-white p-5">
                <h2 className="text-xl font-bold text-[#7A1A1A]">Vendor performance</h2>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-sm">
                    <thead><tr className="border-b text-slate-500"><th className="py-2">Provider</th><th>Completed</th><th>Paid GMV</th><th>Avg. rating</th></tr></thead>
                    <tbody>
                      {(analytics.vendorPerformance || []).map((provider) => <tr key={provider.providerId} className="border-b last:border-0">
                        <td className="py-3 font-medium">{provider.businessName || "Provider"}</td><td>{provider.completedJobs}</td><td>{money(provider.grossPayments)}</td><td>{provider.averageRating || "—"}</td>
                      </tr>)}
                      {!analytics.vendorPerformance?.length && <tr><td colSpan="4" className="py-4 text-slate-500">No provider activity in this range.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </section>
              <section className="rounded-2xl border border-orange-100 bg-white p-5">
                <h2 className="text-xl font-bold text-[#7A1A1A]">District operations</h2>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[480px] text-left text-sm">
                    <thead><tr className="border-b text-slate-500"><th className="py-2">District</th><th>Bookings</th><th>Completed</th><th>Paid GMV</th></tr></thead>
                    <tbody>
                      {(analytics.districtOperations || []).map((district) => <tr key={district.district} className="border-b last:border-0">
                        <td className="py-3 font-medium">{district.district}</td><td>{district.bookings}</td><td>{district.completedBookings}</td><td>{money(district.grossPayments)}</td>
                      </tr>)}
                      {!analytics.districtOperations?.length && <tr><td colSpan="4" className="py-4 text-slate-500">No district activity in this range.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>

            <section className="mt-6 rounded-2xl border border-orange-100 bg-white p-5">
              <h2 className="text-xl font-bold text-[#7A1A1A]">Vendor payout settlements</h2>
              <p className="mt-1 text-sm text-slate-600">Mark a request paid only after the external settlement is confirmed. This screen records status; it does not transfer funds.</p>
              <div className="mt-4 space-y-3">
                {payoutRequests.filter((request) => !["PAID", "FAILED"].includes(request.status)).map((request) => (
                  <form key={request.id} onSubmit={(event) => void updatePayout(event, request)} className="grid gap-3 rounded-xl border border-slate-100 bg-slate-50 p-4 lg:grid-cols-[1fr_150px_1fr_1fr_auto]">
                    <div className="text-sm"><p className="font-semibold">{request.business_name || request.provider_name || "Provider"}</p><p className="text-slate-500">{money(request.amount)} · {request.status} · {new Date(request.created_at).toLocaleDateString("en-IN")}</p></div>
                    <select name="status" defaultValue={request.status === "REQUESTED" ? "PROCESSING" : request.status} className="rounded-lg border border-slate-300 px-2 py-2 text-sm">
                      <option value="PROCESSING">Processing</option><option value="PAID">Paid (settled)</option><option value="ON_HOLD">On hold</option><option value="FAILED">Failed / return</option>
                    </select>
                    <input name="external_reference" defaultValue={request.external_reference || ""} maxLength="120" placeholder="Settlement reference" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                    <input name="operations_note" defaultValue={request.operations_note || ""} maxLength="500" placeholder="Operations note" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                    <button type="submit" disabled={savingId === request.id} className="rounded-lg bg-[#7A1A1A] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{savingId === request.id ? "Saving..." : "Update"}</button>
                  </form>
                ))}
                {!payoutRequests.some((request) => !["PAID", "FAILED"].includes(request.status)) && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No open payout requests.</p>}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
