import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Loader2, Mail } from "lucide-react";
import { motion } from "framer-motion";

import { getAuthErrorMessage, resetPassword } from "../lib/supabaseAuth";

export default function ForgetPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess(false);
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError("Enter the email address linked to your account.");
      return;
    }

    setLoading(true);
    try {
      await resetPassword(cleanEmail, `${window.location.origin}/reset-password`);
      setSuccess(true);
    } catch (requestError) {
      setError(getAuthErrorMessage(requestError, "We could not send a reset link. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#fff9f2] px-4 py-10">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-orange-200/50 blur-3xl" />
        <div className="absolute -bottom-28 -left-24 h-80 w-80 rounded-full bg-amber-200/50 blur-3xl" />
      </div>

      <motion.section
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative w-full max-w-md rounded-[2rem] border border-orange-100 bg-white p-6 shadow-[0_24px_70px_-35px_rgba(122,26,26,0.35)] sm:p-9"
        aria-labelledby="forgot-password-title"
      >
        <Link to="/login" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#7A1A1A]">
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back to sign in
        </Link>

        <div className="mt-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-orange-700">
            <Mail aria-hidden="true" className="h-7 w-7" />
          </div>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-orange-700">Account recovery</p>
          <h1 id="forgot-password-title" className="mt-2 text-3xl font-bold text-[#7A1A1A]">Forgot password?</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Enter your account email and we’ll send instructions to reset your password.
          </p>
        </div>

        {success ? (
          <div role="status" aria-live="polite" className="mt-7 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
            <CheckCircle2 aria-hidden="true" className="mx-auto h-8 w-8 text-emerald-700" />
            <h2 className="mt-3 font-bold text-emerald-900">Check your inbox</h2>
            <p className="mt-2 text-sm leading-6 text-emerald-800">
              If an account exists for <strong className="break-all">{email.trim()}</strong>, we sent a password reset link. Also check your spam folder.
            </p>
            <button type="button" onClick={() => setSuccess(false)} className="mt-4 text-sm font-bold text-emerald-800 underline">
              Try another email
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <label htmlFor="recovery-email" className="block text-sm font-semibold text-slate-700">
              Email address
            </label>
            <div className="relative -mt-2">
              <Mail aria-hidden="true" className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
              <input
                id="recovery-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                disabled={loading}
                className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-3 outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100 disabled:bg-slate-50"
              />
            </div>

            {error && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#7A1A1A] px-4 py-3.5 font-bold text-white transition hover:bg-[#641414] focus:outline-none focus:ring-4 focus:ring-red-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" /> : <Mail aria-hidden="true" className="h-5 w-5" />}
              {loading ? "Sending instructions..." : "Send reset link"}
            </button>
          </form>
        )}

        <p className="mt-7 text-center text-sm text-slate-600">
          Need help? <Link to="/contact" className="font-semibold text-orange-700 hover:underline">Contact support</Link>
        </p>
      </motion.section>
    </main>
  );
}
