import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { getCurrentUser } from "../lib/supabaseAuth";
import { SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_WHATSAPP_URL } from "../lib/support";
import {
  createSupportTicket,
  fetchSupportMessages,
  fetchSupportTickets,
  replyToSupportTicket,
} from "../lib/supportTickets";

const categories = [
  ["BOOKING", "Booking"],
  ["PAYMENT", "Payment"],
  ["ACCOUNT", "Account"],
  ["PROVIDER", "Provider"],
  ["OTHER", "Other"],
];

export default function SupportCenter() {
  const [user, setUser] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [selected, setSelected] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState({ subject: "", category: "BOOKING", message: "" });
  const [reply, setReply] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const refreshTickets = useCallback(async () => {
    const rows = await fetchSupportTickets();
    setTickets(rows);
    return rows;
  }, []);

  const refreshMessages = useCallback(async (ticketId) => {
    const rows = await fetchSupportMessages(ticketId);
    setMessages(rows);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => getCurrentUser())
      .then(async (currentUser) => {
        if (!active) return;
        setUser(currentUser);
        if (currentUser) {
          const rows = await refreshTickets();
          if (active && rows.length) {
            setSelected(rows[0]);
            await refreshMessages(rows[0].id);
          }
        }
      })
      .catch((cause) => {
        console.error("Support tickets could not be loaded:", cause);
        if (active) setError(cause.message || "Support is temporarily unavailable.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [refreshMessages, refreshTickets]);

  const selectTicket = async (ticket) => {
    setSelected(ticket);
    setMessages([]);
    try {
      await refreshMessages(ticket.id);
    } catch (cause) {
      console.error("Support conversation could not be loaded:", cause);
      toast.error(cause.message || "Conversation could not be loaded.");
    }
  };

  const submitTicket = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      const ticket = await createSupportTicket(draft);
      setDraft({ subject: "", category: "BOOKING", message: "" });
      await refreshTickets();
      await selectTicket(ticket);
      toast.success(`Support ticket ${ticket.ticket_ref} created.`);
    } catch (cause) {
      console.error("Support ticket creation failed:", cause);
      toast.error(cause.message || "Ticket could not be created.");
    } finally {
      setSubmitting(false);
    }
  };

  const sendReply = async (event) => {
    event.preventDefault();
    if (!selected || !reply.trim()) return;
    setSubmitting(true);
    try {
      await replyToSupportTicket(selected.id, reply);
      setReply("");
      await refreshMessages(selected.id);
      const rows = await refreshTickets();
      setSelected(rows.find((ticket) => ticket.id === selected.id) || selected);
    } catch (cause) {
      console.error("Support reply failed:", cause);
      toast.error(cause.message || "Reply could not be sent.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#FFF9F2] px-4 pb-24 pt-24 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <header className="rounded-3xl bg-[#7A1A1A] p-6 text-white sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-200">Sanskaraa Services</p>
          <h1 className="mt-2 text-3xl font-bold">Support centre</h1>
          <p className="mt-2 text-sm text-orange-100">Create a ticket or continue a conversation with the operations team.</p>
          <div className="mt-4 flex flex-wrap gap-3 text-sm font-semibold">
            <a href={`tel:${SUPPORT_PHONE}`} className="rounded-lg bg-white/10 px-3 py-2 hover:bg-white/20">Call support</a>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="rounded-lg bg-white/10 px-3 py-2 hover:bg-white/20">Email support</a>
            <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noreferrer" className="rounded-lg bg-white/10 px-3 py-2 hover:bg-white/20">WhatsApp</a>
          </div>
        </header>

        {loading ? (
          <p className="mt-8 text-center text-sm text-slate-600">Loading support...</p>
        ) : !user ? (
          <section className="mt-6 rounded-2xl border border-orange-100 bg-white p-6">
            <h2 className="text-lg font-bold text-slate-800">Sign in to create or track support tickets</h2>
            <p className="mt-2 text-sm text-slate-600">Your ticket history is private to your account.</p>
            <Link to="/login" className="mt-4 inline-flex rounded-xl bg-[#800000] px-4 py-2.5 text-sm font-bold text-white">Sign in</Link>
          </section>
        ) : (
          <>
            {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
              <section className="rounded-2xl border border-orange-100 bg-white p-5">
                <h2 className="text-lg font-bold text-[#7A1A1A]">Create a support ticket</h2>
                <form onSubmit={submitTicket} className="mt-4 space-y-3">
                  <label className="block text-sm font-semibold text-slate-700">
                    Subject
                    <input required minLength={4} maxLength={140} value={draft.subject} onChange={(event) => setDraft((current) => ({ ...current, subject: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
                  </label>
                  <label className="block text-sm font-semibold text-slate-700">
                    Category
                    <select value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
                      {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                  <label className="block text-sm font-semibold text-slate-700">
                    Details
                    <textarea required minLength={10} maxLength={4000} rows="5" value={draft.message} onChange={(event) => setDraft((current) => ({ ...current, message: event.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
                  </label>
                  <button disabled={submitting} className="w-full rounded-lg bg-[#800000] px-4 py-3 text-sm font-bold text-white disabled:opacity-60">{submitting ? "Sending..." : "Create ticket"}</button>
                </form>

                <h2 className="mt-7 border-t border-slate-100 pt-5 text-lg font-bold text-[#7A1A1A]">Your tickets</h2>
                <div className="mt-3 space-y-2">
                  {tickets.length ? tickets.map((ticket) => (
                    <button key={ticket.id} type="button" onClick={() => void selectTicket(ticket)} className={`w-full rounded-xl border p-3 text-left ${selected?.id === ticket.id ? "border-orange-400 bg-orange-50" : "border-slate-200 bg-white"}`}>
                      <span className="flex items-center justify-between gap-2"><b className="text-sm">{ticket.ticket_ref}</b><span className="text-xs">{ticket.status.replaceAll("_", " ")}</span></span>
                      <span className="mt-1 block truncate text-sm text-slate-600">{ticket.subject}</span>
                    </button>
                  )) : <p className="text-sm text-slate-500">No support tickets yet.</p>}
                </div>
              </section>

              <section className="flex min-h-[420px] flex-col rounded-2xl border border-orange-100 bg-white p-5">
                {selected ? (
                  <>
                    <header className="border-b border-slate-100 pb-4">
                      <p className="text-xs font-bold uppercase tracking-wide text-orange-700">{selected.ticket_ref} · {selected.category}</p>
                      <h2 className="mt-1 text-lg font-bold text-slate-800">{selected.subject}</h2>
                      <p className="mt-1 text-sm text-slate-600">Status: {selected.status.replaceAll("_", " ")}</p>
                    </header>
                    <div className="flex-1 space-y-3 overflow-y-auto py-4">
                      {messages.map((item) => (
                        <article key={item.id} className={`max-w-[90%] rounded-xl p-3 text-sm ${item.sender_id === user.id ? "ml-auto bg-orange-100 text-slate-800" : "bg-slate-100 text-slate-800"}`}>
                          <p className="mb-1 text-[11px] font-semibold text-slate-500">{item.sender_id === user.id ? "You" : "Support team"} · {new Date(item.created_at).toLocaleString("en-IN")}</p>
                          <p className="whitespace-pre-wrap">{item.message}</p>
                        </article>
                      ))}
                    </div>
                    {["RESOLVED", "CLOSED"].includes(selected.status) ? (
                      <p className="border-t border-slate-100 pt-3 text-sm text-slate-500">This ticket is closed. Create a new ticket if you still need help.</p>
                    ) : (
                      <form onSubmit={sendReply} className="flex gap-2 border-t border-slate-100 pt-3">
                        <input required maxLength={4000} value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Write a reply..." className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                        <button disabled={submitting || !reply.trim()} className="rounded-lg bg-[#800000] px-4 py-2 text-sm font-bold text-white disabled:opacity-60">Send</button>
                      </form>
                    )}
                  </>
                ) : <p className="m-auto text-center text-sm text-slate-500">Select a ticket to view its conversation.</p>}
              </section>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
