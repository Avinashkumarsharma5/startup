import React, { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Loader2, Phone, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import { getOrCreateUserProfile, updateUserProfile } from "../../lib/profile";
import { getCurrentUser, signOut } from "../../lib/supabaseAuth";

export default function MobileNumber() {
  const navigate = useNavigate();
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSave = async (event) => {
    event.preventDefault();
    if (!/^[6-9]\d{9}$/.test(phone)) {
      toast.error("Enter a valid 10-digit Indian mobile number.");
      return;
    }

    setLoading(true);
    try {
      const user = await getCurrentUser();
      if (!user) {
        toast.error("Your session has ended. Please sign in again.");
        navigate("/login", { replace: true });
        return;
      }

      await getOrCreateUserProfile(user);
      await updateUserProfile(user.id, { phone: `+91${phone}` });
      toast.success("Contact mobile number saved.");
      navigate("/", { replace: true });
    } catch (error) {
      console.error("Could not save contact number:", error);
      toast.error(error.message || "Mobile number could not be saved.");
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchAccount = async () => {
    setLoading(true);
    try {
      await signOut();
      navigate("/login", { replace: true });
    } catch (error) {
      toast.error(error.message || "Could not sign out.");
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

      <motion.section
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative w-full max-w-md rounded-[2rem] border border-orange-100 bg-white p-6 shadow-[0_24px_70px_-35px_rgba(122,26,26,0.35)] sm:p-9"
        aria-labelledby="mobile-title"
      >
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-orange-700">
          <Phone aria-hidden="true" className="h-7 w-7" />
        </div>
        <p className="mt-5 text-center text-xs font-bold uppercase tracking-[0.2em] text-orange-700">One last step</p>
        <h1 id="mobile-title" className="mt-2 text-center text-3xl font-bold text-[#7A1A1A]">Add a contact number</h1>
        <p className="mt-3 text-center text-sm leading-6 text-slate-600">
          We use this number for booking communication and service updates.
        </p>

        <form onSubmit={handleSave} className="mt-7 space-y-5">
          <label htmlFor="mobile-number" className="block text-sm font-semibold text-slate-700">
            Indian mobile number
            <span className="mt-1.5 flex overflow-hidden rounded-xl border border-slate-200 focus-within:border-orange-400 focus-within:ring-4 focus-within:ring-orange-100">
              <span className="flex items-center border-r border-slate-200 bg-slate-50 px-3 text-sm text-slate-600">+91</span>
              <input
                id="mobile-number"
                name="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                required
                pattern="[6-9][0-9]{9}"
                maxLength={10}
                minLength={10}
                value={phone}
                onChange={(event) => setPhone(event.target.value.replace(/\D/g, "").slice(0, 10))}
                placeholder="9876543210"
                disabled={loading}
                className="min-w-0 flex-1 px-3 py-3 outline-none disabled:bg-slate-50"
              />
            </span>
          </label>

          <p role="note" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
            <ShieldCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            This step saves a contact number; it does not verify ownership by SMS or OTP.
          </p>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#7A1A1A] px-4 py-3.5 font-bold text-white transition hover:bg-[#641414] focus:outline-none focus:ring-4 focus:ring-red-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" /> : null}
            {loading ? "Saving..." : "Continue"}
            {!loading && <ArrowRight aria-hidden="true" className="h-4 w-4" />}
          </button>
        </form>

        <button type="button" onClick={handleSwitchAccount} disabled={loading} className="mt-5 w-full text-center text-sm font-semibold text-slate-500 hover:text-[#7A1A1A] disabled:opacity-50">
          Sign out and use another account
        </button>
      </motion.section>
    </main>
  );
}
