import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Mail,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import toast from "react-hot-toast";

import { getOrCreateUserProfile } from "../../lib/profile";
import {
  getAuthErrorMessage,
  getCurrentUser,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  subscribeToAuthState,
} from "../../lib/supabaseAuth";
import { getRoleFromProfile, getVendorApplicationForUser } from "../../lib/roleAccess";

const BOOKING_RETURN_PATHS = new Set(["/search", "/bookingspage"]);

async function getPostLoginPath(user, profile, returnTo) {
  const role = getRoleFromProfile(profile);
  if (role === "UNKNOWN") throw new Error("Your account role could not be loaded. Please contact support.");
  if (["ADMIN", "SUPER_ADMIN", "STAFF"].includes(role)) return "/admin/dashboard";

  const application = await getVendorApplicationForUser(user.id);
  const status = String(application?.status || profile.vendorApplicationStatus || "").toUpperCase();
  if (status === "APPROVED") return "/vendor/dashboard";
  if (["PENDING", "REJECTED", "SUSPENDED"].includes(status)) return "/vendor-registration";
  if (role === "CUSTOMER" && BOOKING_RETURN_PATHS.has(returnTo)) return returnTo;
  return profile.phone ? "/" : "/mobile";
}

export default function Auth() {
  const navigate = useNavigate();
  const location = useLocation();
  const isSignUp = location.pathname.toLowerCase() === "/signup";
  const returnToFromLogin = location.state?.returnTo
    || new URLSearchParams(location.search).get("returnTo");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const handlingAuth = useRef(false);

  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeToAuthState(async (event, session) => {
      if (event === "SIGNED_OUT") {
        handlingAuth.current = false;
        return;
      }
      if (!["INITIAL_SESSION", "SIGNED_IN"].includes(event) || !session?.user || handlingAuth.current) return;

      handlingAuth.current = true;
      try {
        const profile = await getOrCreateUserProfile(session.user);
        const destination = await getPostLoginPath(session.user, profile, returnToFromLogin);
        if (active) navigate(destination, { replace: true });
      } catch (error) {
        handlingAuth.current = false;
        if (active) setLoading(false);
        if (active) toast.error(getAuthErrorMessage(error, "You are signed in, but your profile could not be loaded."));
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [navigate, returnToFromLogin]);

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      const callbackUrl = new URL(`${window.location.origin}/auth`);
      if (BOOKING_RETURN_PATHS.has(returnToFromLogin)) {
        callbackUrl.searchParams.set("returnTo", returnToFromLogin);
      }
      await signInWithGoogle(callbackUrl.toString());
    } catch (error) {
      toast.error(getAuthErrorMessage(error, "Google sign-in could not be started. Check OAuth configuration."));
      setLoading(false);
    }
  };

  const handleEmailAuth = async (event) => {
    event.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || (isSignUp && !name.trim())) {
      toast.error(isSignUp ? "Enter your name and email address." : "Enter your email address.");
      return;
    }
    if (isSignUp && password.length < 8) {
      toast.error("Use a password with at least 8 characters.");
      return;
    }
    if (!password) {
      toast.error("Enter your password.");
      return;
    }

    setLoading(true);
    try {
      if (isSignUp) {
        const result = await signUpWithEmail({ name, email: cleanEmail, password });
        if (!result.session) {
          toast.success("If registration succeeded, check your email for a verification link before signing in.");
          setPassword("");
          setLoading(false);
          navigate("/login", { replace: true });
          return;
        }
      } else {
        await signInWithEmail({ email: cleanEmail, password });
        const user = await getCurrentUser();
        if (!user) throw new Error("Sign-in finished without an active session. Please try again.");
      }
    } catch (error) {
      toast.error(getAuthErrorMessage(error, isSignUp ? "Account could not be created." : "Unable to sign in."));
      setLoading(false);
    }
  };

  const switchMode = () => {
    setPassword("");
    navigate(isSignUp ? "/login" : "/signup", {
      replace: true,
      state: location.state,
    });
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#fff9f2] px-4 py-10">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-28 -top-28 h-80 w-80 rounded-full bg-orange-200/50 blur-3xl" />
        <div className="absolute -bottom-36 -right-20 h-96 w-96 rounded-full bg-amber-200/50 blur-3xl" />
      </div>

      <motion.section
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative w-full max-w-md overflow-hidden rounded-[2rem] border border-orange-100 bg-white shadow-[0_24px_70px_-35px_rgba(122,26,26,0.35)]"
        aria-labelledby="auth-title"
      >
        <div className="h-2 bg-gradient-to-r from-[#7A1A1A] via-orange-500 to-amber-400" />
        <div className="px-6 py-8 sm:px-9 sm:py-10">
          <div className="text-center">
            <img src="/images/sanskaraa-logo.png" alt="" className="mx-auto h-16 w-16 object-contain" />
            <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-orange-700">Sanskaraa Services</p>
            <h1 id="auth-title" className="mt-2 text-3xl font-bold tracking-tight text-[#7A1A1A]">
              {isSignUp ? "Create your account" : "Welcome back"}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {isSignUp
                ? "Join your local services marketplace."
                : "Sign in to manage bookings and find trusted services."}
            </p>
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="mt-7 flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-orange-300 hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : (
              <span aria-hidden="true" className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 font-bold text-blue-600">G</span>
            )}
            Continue with Google
          </button>

          <div className="my-6 flex items-center gap-3 text-xs font-medium uppercase tracking-wide text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />
            or use email
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-4">
            {isSignUp && (
              <label className="block text-sm font-semibold text-slate-700">
                Full name
                <span className="relative mt-1.5 block">
                  <UserRound aria-hidden="true" className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                  <input
                    autoComplete="name"
                    required
                    maxLength={100}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Your name"
                    className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-3 font-normal outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
                  />
                </span>
              </label>
            )}

            <label className="block text-sm font-semibold text-slate-700">
              Email address
              <span className="relative mt-1.5 block">
                <Mail aria-hidden="true" className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                <input
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-3 font-normal outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
                />
              </span>
            </label>

            <label className="block text-sm font-semibold text-slate-700">
              Password
              <span className="relative mt-1.5 block">
                <LockKeyhole aria-hidden="true" className="absolute left-3 top-3 h-5 w-5 text-slate-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  required
                  minLength={isSignUp ? 8 : 1}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={isSignUp ? "At least 8 characters" : "Enter your password"}
                  className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-12 font-normal outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-2.5 rounded-md p-1 text-slate-500 hover:bg-slate-100"
                >
                  {showPassword ? <EyeOff aria-hidden="true" className="h-5 w-5" /> : <Eye aria-hidden="true" className="h-5 w-5" />}
                </button>
              </span>
            </label>

            {!isSignUp && (
              <div className="flex justify-end">
                <Link to="/forget-password" className="text-sm font-semibold text-orange-700 hover:text-[#7A1A1A] hover:underline">
                  Forgot password?
                </Link>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#7A1A1A] px-4 py-3.5 font-bold text-white shadow-sm transition hover:bg-[#641414] focus:outline-none focus:ring-4 focus:ring-red-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" /> : null}
              {loading ? "Please wait..." : isSignUp ? "Create account" : "Sign in"}
              {!loading && <ArrowRight aria-hidden="true" className="h-4 w-4" />}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            {isSignUp ? "Already have an account?" : "New to Sanskaraa?"}{" "}
            <button type="button" onClick={switchMode} className="font-bold text-orange-700 hover:underline">
              {isSignUp ? "Sign in" : "Create account"}
            </button>
          </p>

          <p className="mt-7 flex items-center justify-center gap-2 text-center text-xs text-slate-500">
            <ShieldCheck aria-hidden="true" className="h-4 w-4 shrink-0 text-emerald-700" />
            Your account is protected by Supabase authentication.
          </p>
        </div>
      </motion.section>
    </main>
  );
}
