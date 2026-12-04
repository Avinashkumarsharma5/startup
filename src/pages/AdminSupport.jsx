import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  fetchSupportMessages,
  fetchSupportTickets,
  replyToSupportTicket,
  updateSupportTicketStatus,
} from "../lib/supportTickets";

const statuses = ["OPEN", "IN_PROGRESS", "WAITING_CUSTOMER", "RESOLVED", "CLOSED"];

export default function AdminSupport() {
  const [tickets, setTickets] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [reply, setReply] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    const rows = await fetchSupportTickets({ operations: true });
    setTickets(rows);
    if (selected) setSelected(rows.find((ticket) => ticket.id === selected.id) || null);
    return rows;
  }, [selected]);

  useEffect(() => {
    let active = true;
    refresh()
      .then((rows) => { if (active && rows.length) setSelected(rows[0]); })
      .catch((cause) => {
        console.error("Support queue could not be loaded:", cause);
        if (active) setError(cause.message || "Support queue could not be loaded.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    if (!selected) {
      setMessages([]);
      return () => { active = false; };
    }
    fetchSupportMessages(selected.id)
      .then((rows) => { if (active) setMessages(rows); })
      .catch((cause) => {
        console.error("Support conversation could not be loaded:", cause);
        if (active) setError(cause.message || "Conversation could not be loaded.");
      });
    return () => { active = false; };
  }, [selected?.id]);

  const saveStatus = async (status) => {
    if (!selected) return;
    setSaving(true);
    try {
      await updateSupportTicketStatus(selected.id, status);
      await refresh();
      toast.success("Ticket status updated.");
    } catch (cause) {
      console.error("Support status update failed:", cause);
      toast.error(cause.message || "Ticket status could not be updated.");
    } finally {
      setSaving(false);
    }
  };

  const sendReply = async (event) => {
    event.preventDefault();
    if (!selected || !reply.trim()) return;
    setSaving(true);
    try {
      await replyToSupportTicket(selected.id, reply);
      setReply("");
      setMessages(await fetchSupportMessages(selected.id));
      await refresh();
      toast.success("Reply sent.");
    } catch (cause) {
      console.error("Support reply failed:", cause);
      toast.error(cause.message || "Reply could not be sent.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <main className="min-h-screen bg-[#FFF9F2] p-8 text-slate-600">Loading support queue...</main>;
  return (
    <main className="min-h-screen bg-[#FFF9F2] px-4 pb-24 pt-24 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <h1 className="text-3xl font-bold text-[#7A1A1A]">Support queue</h1>
        <p className="mt-2 text-sm text-slate-600">Customer tickets are visible only to the ticket owner and operations roles.</p>
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <section className="space-y-2">
            {tickets.length ? tickets.map((ticket) => (
              <button key={ticket.id} type="button" onClick={() => setSelected(ticket)} className={`w-full rounded-xl border p-4 text-left ${selected?.id === ticket.id ? "border-orange-400 bg-orange-50" : "border-orange-100 bg-white"}`}>
                <span className="flex items-center justify-between gap-2"><b>{ticket.ticket_ref}</b><span className="text-xs">{ticket.status.replaceAll("_", " ")}</span></span>
                <span className="mt-1 block text-sm font-semibold">{ticket.subject}</span>
                <span className="mt-1 block text-xs text-slate-500">{ticket.category} · {new Date(ticket.updated_at).toLocaleString("en-IN")}</span>
              </button>
            )) : <p className="rounded-xl bg-white p-5 text-sm text-slate-500">No support tickets.</p>}
          </section>
          <section className="flex min-h-[480px] flex-col rounded-2xl border border-orange-100 bg-white p-5">
            {selected ? (
              <>
                <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div><p className="text-xs font-bold uppercase tracking-wide text-orange-700">{selected.ticket_ref} · {selected.category}</p><h2 className="mt-1 text-lg font-bold">{selected.subject}</h2></div>
                  <select disabled={saving} value={selected.status} onChange={(event) => void saveStatus(event.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                    {statuses.map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}
                  </select>
                </header>
                <div className="flex-1 space-y-3 overflow-y-auto py-4">
                  {messages.map((item) => (
                    <article key={item.id} className={`max-w-[90%] rounded-xl p-3 text-sm ${item.sender_id === selected.customer_id ? "bg-orange-50" : "ml-auto bg-slate-100"}`}>
                      <p className="mb-1 text-[11px] font-semibold text-slate-500">{item.sender_id === selected.customer_id ? "Customer" : "Operations"} · {new Date(item.created_at).toLocaleString("en-IN")}</p>
                      <p className="whitespace-pre-wrap">{item.message}</p>
                    </article>
                  ))}
                </div>
                {["RESOLVED", "CLOSED"].includes(selected.status) ? <p className="border-t border-slate-100 pt-3 text-sm text-slate-500">Reopen the ticket to continue the conversation.</p> : (
                  <form onSubmit={sendReply} className="flex gap-2 border-t border-slate-100 pt-3">
                    <input required maxLength={4000} value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Reply to customer..." className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                    <button disabled={saving || !reply.trim()} className="rounded-lg bg-[#800000] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">Send</button>
                  </form>
                )}
              </>
            ) : <p className="m-auto text-center text-sm text-slate-500">Select a ticket to review it.</p>}
          </section>
        </div>
      </div>
    </main>
  );
}
