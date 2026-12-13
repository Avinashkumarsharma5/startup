import React, { useEffect, useState } from "react";
import { Calendar, Clock, MapPin, Search, XCircle } from "lucide-react";
import toast from "react-hot-toast";
import { subscribeToAuthState } from "../lib/supabaseAuth";
import {
  approveBookingQuotation,
  fetchBookingQuotations,
  rejectBookingQuotation,
  subscribeToUserBookings,
  updatePendingBookingDetails,
} from "../lib/bookings";
import { subscribeToBookingLocation } from "../lib/liveLocations";
import { startBookingPayment } from "../lib/payments";
import { fetchReviewsForBookings, submitBookingReview } from "../lib/reviews";
import { requestBookingCancellation, requestBookingReschedule } from "../modules/bookings/cancellationService";
import { fetchBookingTimeline } from "../modules/bookings/bookingService";

function statusTone(status) {
  if (["Completed"].includes(status)) return "bg-emerald-100 text-emerald-800";
  if (["Cancelled", "Rejected"].includes(status)) return "bg-red-100 text-red-700";
  if (["Assigned", "Accepted", "On the way", "Arrived", "In progress"].includes(status)) return "bg-blue-100 text-blue-800";
  return "bg-amber-100 text-amber-800";
}

function LiveLocation({ bookingId }) {
  const [location, setLocation] = useState(null);
  useEffect(() => subscribeToBookingLocation(
    bookingId,
    setLocation,
    (error) => console.error("Live location unavailable:", error),
  ), [bookingId]);
  if (!location?.is_sharing) return null;
  return (
    <a
      href={`https://www.google.com/maps?q=${location.latitude},${location.longitude}`}
      target="_blank"
      rel="noreferrer"
      className="text-sm font-semibold text-[#171717] underline"
    >
      View worker live location
    </a>
  );
}

export default function BookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [quotations, setQuotations] = useState({});
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [editing, setEditing] = useState(null);
  const [reviews, setReviews] = useState({});
  const [reviewingId, setReviewingId] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [timelines, setTimelines] = useState({});

  useEffect(() => {
    let stopBookings;
    let active = true;
    const stopAuth = subscribeToAuthState(async (_event, session) => {
      stopBookings?.();
      const user = session?.user;
      if (!user) {
        setBookings([]);
        setQuotations({});
        return;
      }
      stopBookings = subscribeToUserBookings(
        user.id,
        async (rows) => {
          if (!active) return;
          setBookings(rows);
          try {
            const reviewRows = await fetchReviewsForBookings(rows.map((booking) => booking.id));
            if (active) setReviews(Object.fromEntries(reviewRows.map((review) => [review.booking_id, review])));
          } catch (error) {
            console.error("Could not load booking reviews:", error);
            if (active) toast.error("Booking reviews could not be loaded.");
          }
          const entries = await Promise.all(rows.map(async (booking) => {
            try {
              return [booking.id, await fetchBookingQuotations(booking.id)];
            } catch (error) {
              console.error("Could not load quotation:", error);
              return [booking.id, []];
            }
          }));
          if (active) setQuotations(Object.fromEntries(entries));
          const timelineEntries = await Promise.all(rows.map(async (booking) => {
            try {
              return [booking.id, await fetchBookingTimeline(booking.id)];
            } catch (error) {
              console.error("Could not load booking timeline:", error);
              return [booking.id, []];
            }
          }));
          if (active) setTimelines(Object.fromEntries(timelineEntries));
        },
        (error) => toast.error(error.message || "Bookings could not be loaded."),
      );
    });
    return () => {
      active = false;
      stopAuth();
      stopBookings?.();
    };
  }, []);

  const saveEdit = async (event) => {
    event.preventDefault();
    try {
      await updatePendingBookingDetails(editing);
      toast.success("Booking details updated.");
      setEditing(null);
    } catch (error) {
      toast.error(error.message || "Booking could not be updated.");
    }
  };

  const cancelBooking = async (booking) => {
    const reason = window.prompt("Reason for cancellation:");
    if (!reason || reason.trim().length < 3) return;
    try {
      await requestBookingCancellation(booking.id, reason.trim());
      toast.success("Cancellation request submitted for review.");
    } catch (error) {
      toast.error(error.message || "Booking could not be cancelled.");
    }
  };

  const rescheduleBooking = async (booking) => {
    const requestedDate = window.prompt("Requested new date (YYYY-MM-DD):");
    if (!requestedDate) return;
    const reason = window.prompt("Reason for rescheduling:");
    if (!reason || reason.trim().length < 3) return;
    try {
      await requestBookingReschedule(booking.id, requestedDate, null, reason.trim());
      toast.success("Reschedule request submitted for review.");
    } catch (error) {
      toast.error(error.message || "Reschedule request could not be submitted.");
    }
  };

  const respondToQuote = async (bookingId, quote, approved) => {
    try {
      if (approved) await approveBookingQuotation(quote.id);
      else await rejectBookingQuotation(quote.id);
      setQuotations((current) => ({
        ...current,
        [bookingId]: (current[bookingId] || []).map((item) =>
          item.id === quote.id ? { ...item, status: approved ? "APPROVED" : "REJECTED" } : item
        ),
      }));
      toast.success(approved ? "Quotation approved." : "Quotation rejected.");
    } catch (error) {
      toast.error(error.message || "Quotation could not be updated.");
    }
  };

  const saveReview = async (booking) => {
    setReviewSubmitting(true);
    try {
      const review = await submitBookingReview({
        bookingId: booking.id,
        providerId: booking.providerId,
        rating: reviewRating,
        comment: reviewComment,
      });
      setReviews((current) => ({ ...current, [booking.id]: review }));
      setReviewingId("");
      setReviewComment("");
      setReviewRating(5);
      toast.success("Thank you. Your review was submitted.");
    } catch (error) {
      console.error("Review submission failed:", error);
      toast.error(error.message || "Review could not be submitted.");
    } finally {
      setReviewSubmitting(false);
    }
  };

  const visible = bookings
    .filter((booking) => status === "All" || booking.status === status)
    .filter((booking) => {
      const text = `${booking.event || ""} ${booking.service || ""} ${booking.address || ""}`.toLowerCase();
      return text.includes(search.toLowerCase());
    });

  return (
    <main className="min-h-screen bg-[#FFF2F2] px-4 pb-24 pt-24 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-700">My marketplace</p>
          <h1 className="mt-1 text-3xl font-bold text-[#171717]">My Service Bookings</h1>
          <p className="mt-2 text-sm text-slate-600">Track assignment, quotation, payment and service progress.</p>
        </div>

        <div className="mb-6 grid gap-3 rounded-2xl border border-orange-100 bg-white p-4 sm:grid-cols-[1fr_180px]">
          <label className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search service or address" className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-3 text-sm" />
          </label>
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-3 text-sm">
            {["All", "Pending", "Assigned", "Accepted", "On the way", "Arrived", "In progress", "Completed", "Cancelled", "Rejected"].map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>

        {visible.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-orange-200 bg-white p-10 text-center">
            <XCircle className="mx-auto h-10 w-10 text-orange-300" />
            <h2 className="mt-3 text-lg font-bold text-slate-800">No bookings found</h2>
            <p className="mt-2 text-sm text-slate-500">Search for a worker to create your first booking.</p>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {visible.map((booking) => (
              <article key={booking.id} className="rounded-2xl border border-orange-100 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-orange-700">{booking.service || booking.event || "Local service"}</p>
                    <h2 className="mt-1 text-xl font-bold text-[#171717]">{booking.event || booking.service}</h2>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusTone(booking.status)}`}>{booking.status}</span>
                </div>

                <div className="mt-4 grid gap-2 text-sm text-slate-600">
                  <p className="flex items-center gap-2"><Calendar className="h-4 w-4 text-orange-500" /> {booking.date || "Date to be confirmed"} · <Clock className="h-4 w-4 text-blue-500" /> {booking.time || "Time to be confirmed"}</p>
                  <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-red-500" /> {booking.address || "Address not provided"}</p>
                  {booking.problem && <p className="rounded-xl bg-slate-50 p-3">{booking.problem}</p>}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <div>
                    <p className="text-xs text-slate-500">Payment status</p>
                    <p className="font-bold text-slate-800">{booking.paymentStatus || "UNPAID"}</p>
                  </div>
                  <p className="text-lg font-bold text-[#171717]">₹{Number(booking.totalAmount || 0).toLocaleString("en-IN")}</p>
                </div>

                {["Assigned", "Accepted", "On the way", "Arrived", "In progress"].includes(booking.status) && (
                  <div className="mt-4 rounded-xl border border-orange-100 bg-orange-50 p-3">
                    <LiveLocation bookingId={booking.id} />
                  </div>
                )}

                {(quotations[booking.id] || []).length > 0 && (
                  <div className="mt-4 space-y-3">
                    {(quotations[booking.id] || []).map((quote) => (
                      <div key={quote.id} className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-bold text-[#171717]">Quotation · ₹{Number(quote.amount).toLocaleString("en-IN")}</p>
                            {quote.notes && <p className="mt-1 text-xs text-slate-600">{quote.notes}</p>}
                          </div>
                          <span className="rounded-full bg-white px-2 py-1 text-xs font-bold text-slate-700">{quote.status}</span>
                        </div>
                        {quote.status === "PENDING" && (
                          <div className="mt-3 flex gap-2">
                            <button type="button" onClick={() => respondToQuote(booking.id, quote, true)} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white">Approve</button>
                            <button type="button" onClick={() => respondToQuote(booking.id, quote, false)} className="rounded-lg border border-red-300 px-3 py-2 text-xs font-bold text-red-700">Reject</button>
                          </div>
                        )}
                        {quote.status === "APPROVED" && booking.paymentStatus !== "PAID" && (
                          <button type="button" onClick={async () => {
                            try {
                              await startBookingPayment({ bookingId: booking.id, quotationId: quote.id });
                              toast.success("Payment verified and booking updated.");
                            } catch (error) {
                              toast.error(error.message || "Payment could not be completed.");
                            }
                          }} className="mt-3 rounded-lg bg-[#171717] px-4 py-2 text-xs font-bold text-white">Pay securely online</button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {booking.status === "Completed" && booking.providerId && (
                  <section className="mt-4 rounded-xl border border-orange-100 bg-orange-50 p-4">
                    {reviews[booking.id] ? (
                      <>
                        <p className="font-semibold text-slate-800">Your review · {reviews[booking.id].rating} / 5</p>
                        {reviews[booking.id].comment && <p className="mt-1 text-sm text-slate-600">{reviews[booking.id].comment}</p>}
                      </>
                    ) : reviewingId === booking.id ? (
                      <div>
                        <label className="block text-sm font-semibold text-slate-700">
                          Rating
                          <select value={reviewRating} onChange={(event) => setReviewRating(Number(event.target.value))} className="mt-2 block rounded-lg border border-slate-300 bg-white px-3 py-2">
                            {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} / 5</option>)}
                          </select>
                        </label>
                        <label className="mt-3 block text-sm font-semibold text-slate-700">
                          Comment (optional)
                          <textarea maxLength={2000} rows="3" value={reviewComment} onChange={(event) => setReviewComment(event.target.value)} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2" />
                        </label>
                        <div className="mt-3 flex gap-2">
                          <button type="button" disabled={reviewSubmitting} onClick={() => void saveReview(booking)} className="rounded-lg bg-[#171717] px-3 py-2 text-xs font-bold text-white disabled:opacity-60">{reviewSubmitting ? "Submitting..." : "Submit review"}</button>
                          <button type="button" disabled={reviewSubmitting} onClick={() => setReviewingId("")} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700">Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <button type="button" onClick={() => { setReviewingId(booking.id); setReviewRating(5); setReviewComment(""); }} className="rounded-lg border border-orange-300 bg-white px-3 py-2 text-sm font-semibold text-[#171717]">
                        Rate this completed service
                      </button>
                    )}
                  </section>
                )}

                {booking.status === "Pending" && (
                  <div className="mt-4 flex gap-2">
                    <button type="button" onClick={() => setEditing(booking)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700">Edit details</button>
                    <button type="button" onClick={() => void rescheduleBooking(booking)} className="rounded-lg border border-blue-300 px-3 py-2 text-xs font-semibold text-blue-700">Reschedule</button>
                    <button type="button" onClick={() => cancelBooking(booking)} className="rounded-lg border border-red-300 px-3 py-2 text-xs font-semibold text-red-700">Cancel booking</button>
                  </div>
                )}
                {(timelines[booking.id]?.length || 0) > 0 && (
                  <details className="mt-4 rounded-xl border border-slate-100 px-3 py-2">
                    <summary className="cursor-pointer text-xs font-bold text-slate-700">Status timeline</summary>
                    <ol className="mt-3 space-y-2">
                      {timelines[booking.id].map((entry) => (
                        <li key={entry.id} className="text-xs text-slate-600">
                          <span className="font-semibold text-slate-800">{String(entry.new_status).replaceAll("_", " ")}</span>
                          {entry.reason ? ` · ${entry.reason}` : ""}
                          <time className="ml-2 text-slate-400">{new Date(entry.created_at).toLocaleString("en-IN")}</time>
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
              </article>
            ))}
          </div>
        )}
      </div>

      {editing && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={saveEdit} className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between">
              <h2 className="text-lg font-bold text-[#171717]">Edit pending booking</h2>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-500">Close</button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <input type="date" value={editing.date || ""} onChange={(event) => setEditing({ ...editing, date: event.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <input type="time" value={editing.time || ""} onChange={(event) => setEditing({ ...editing, time: event.target.value })} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <textarea rows="3" value={editing.address || ""} onChange={(event) => setEditing({ ...editing, address: event.target.value })} className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Full address" />
            <textarea rows="3" value={editing.notes || editing.problem || ""} onChange={(event) => setEditing({ ...editing, notes: event.target.value })} className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Work details" />
            <button type="submit" className="mt-4 w-full rounded-lg bg-[#171717] px-4 py-3 text-sm font-bold text-white">Save changes</button>
          </form>
        </div>
      )}
    </main>
  );
}
