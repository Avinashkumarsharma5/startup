import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, KeyRound, Loader2, LockKeyhole } from "lucide-react";
import toast from "react-hot-toast";

import { getAuthErrorMessage } from "../lib/supabaseAuth";
import { requireSupabase } from "../lib/supabase";

export default function ResetPassword() {
  const navigate = useNavigate();
  const [checkingSession, setCheckingSession] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sessionError, setSessionError] = useState("");

  useEffect(() => {
    let active = true;
    let subscription;

    try {
      const client = requireSupabase();
      const authState = client.auth.onAuthStateChange((event, session) => {
        if (!active) return;
        if (event === "PASSWORD_RECOVERY" || event === "INITIAL_SESSION") {
          setHasSession(Boolean(session));
          setCheckingSession(false);
        } else if (event === "SIGNED_OUT") {
          setHasSession(false);
        }
      });
      subscription = authState.data.subscription;

      client.auth.getSession()
        .then(({ data, error }) => {
          if (error) throw error;
          if (active) setHasSession(Boolean(data.session));
        })
        .catch((error) => {
          if (active) setSessionError(getAuthErrorMessage(error, "The reset link could not be verified."));
        })
        .finally(() => {
          if (active) setCheckingSession(false);
        });
    } catch (error) {
      setSessionError(getAuthErrorMessage(error, "Password reset is temporarily unavailable."));
      setCheckingSession(false);
    }

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!hasSession) {
      setSessionError("Your reset link is invalid or expired. Request a new one to continue.");
      return;
    }
    if (password.length < 8) {
      setSessionError("Choose a password with at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setSessionError("The passwords do not match.");
      return;
    }

    setSessionError("");
    setLoading(true);
    try {
      const { error } = await requireSupabase().auth.updateUser({ password });
      if (error) throw error;

      toast.success("Your password has been updated.");
      try {
        const { error: signOutError } = await requireSupabase().auth.signOut();
        if (signOutError) throw signOutError;
        navigate("/login", { replace: true });
      } catch (signOutError) {
        toast.error("Password changed, but this session could not be closed. Please sign out after continuing.");
        navigate("/", { replace: true });
      }
    } catch (error) {
      setSessionError(getAuthErrorMessage(error, "Password could not be updated. Request a new reset link."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#fff9f2] px-4 py-10">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-24 -top-24 h-80 w-80 rounded-full bg-orange-200/50 blur-3xl" />
        <div className="absolute -bottom-28 -right-24 h-80 w-80 rounded-full bg-amber-200/50 blur-3xl" />
      </div>

      <section className="relative w-full max-w-md rounded-[2rem] border border-orange-100 bg-white p-6 shadow-[0_24px_70px_-35px_rgba(122,26,26,0.35)] sm:p-9" aria-labelledby="reset-password-title">
        <Link to="/login" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#7A1A1A]">
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back to sign in
        </Link>

        <div className="mt-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-orange-700">
            <KeyRound aria-hidden="true" className="h-7 w-7" />
          </div>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.2em] text-orange-700">Account recovery</p>
          <h1 id="reset-password-title" className="mt-2 text-3xl font-bold text-[#7A1A1A]">Set a new password</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">Choose a strong password you have not used for this account before.</p>
        </div>

        {checkingSession ? (
          <div role="status" className="mt-8 flex items-center justify-center gap-3 rounded-xl bg-slate-50 p-5 text-sm text-slate-600">
            <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin text-orange-700" />
            Verifying your reset link...
          </div>
        ) : !hasSession ? (
          <div className="mt-7 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-center">
            <p role="alert" className="text-sm leading-6 text-amber-900">
              {sessionError || "This reset link is invalid or expired. Request a fresh link to choose a new password."}
            </p>
            <Link to="/forget-password" className="mt-4 inline-flex items-center justify-center rounded-xl bg-[#7A1A1A] px-5 py-3 text-sm font-bold text-white hover:bg-[#641414]">
              Request a new reset link
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <label htmlFor="new-password" className="block text-sm font-semibold text-slate-700">New password</label>
            <div className="relative -mt-2">
              <LockKeyhole aria-hidden="true" className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
              <input
                id="new-password"
                name="new-password"
                type={showPasswords ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="At least 8 characters"
                disabled={loading}
                className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-12 outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100 disabled:bg-slate-50"
              />
              <button
                type="button"
                onClick={() => setShowPasswords((visible) => !visible)}
                aria-label={showPasswords ? "Hide passwords" : "Show passwords"}
                className="absolute right-3 top-2.5 rounded-md p-1 text-slate-500 hover:bg-slate-100"
              >
                {showPasswords ? <EyeOff aria-hidden="true" className="h-5 w-5" /> : <Eye aria-hidden="true" className="h-5 w-5" />}
              </button>
            </div>

            <label htmlFor="confirm-password" className="block text-sm font-semibold text-slate-700">Confirm new password</label>
            <div className="relative -mt-2">
              <LockKeyhole aria-hidden="true" className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
              <input
                id="confirm-password"
                name="confirm-password"
                type={showPasswords ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Enter the new password again"
                disabled={loading}
                className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-3 outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100 disabled:bg-slate-50"
              />
            </div>

            <p className="text-xs text-slate-500">Use at least 8 characters. Avoid reusing a password from another site.</p>
            {sessionError && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                {sessionError}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#7A1A1A] px-4 py-3.5 font-bold text-white transition hover:bg-[#641414] focus:outline-none focus:ring-4 focus:ring-red-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" /> : null}
              {loading ? "Updating password..." : "Update password"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
