import { isSupabaseConfigured, requireSupabase } from "./supabase";

export async function signUpWithEmail({ name, email, password, redirectTo = `${window.location.origin}/auth` }) {
  const client = requireSupabase();
  const { data, error } = await client.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: { emailRedirectTo: redirectTo, data: { name: name.trim() } },
  });
  if (error) throw error;
  return data;
}

export async function signInWithEmail({ email, password }) {
  const { data, error } = await requireSupabase().auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error) throw error;
  return data;
}

export async function signInWithGoogle(redirectTo = window.location.origin) {
  const { data, error } = await requireSupabase().auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo },
  });
  if (error) throw error;
  return data;
}

export async function signOut() {
  const { error } = await requireSupabase().auth.signOut();
  if (error) throw error;
}

export async function resetPassword(email, redirectTo = `${window.location.origin}/reset-password`) {
  const { error } = await requireSupabase().auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo });
  if (error) throw error;
}

export function getAuthErrorMessage(error, fallback = "Authentication could not be completed. Please try again.") {
  const message = String(error?.message || "").toLowerCase();
  const code = String(error?.code || "").toLowerCase();
  const status = Number(error?.status);

  if (message.includes("invalid login credentials") || code === "invalid_credentials") {
    return "Email or password is incorrect.";
  }
  if (message.includes("email not confirmed")) {
    return "Verify your email using the link we sent, then sign in.";
  }
  if (message.includes("rate limit") || status === 429) {
    return "Too many attempts. Please wait a few minutes and try again.";
  }
  if (message.includes("password") && (message.includes("weak") || message.includes("least"))) {
    return "Choose a stronger password with at least 8 characters.";
  }
  if (message.includes("redirect") && (message.includes("allow") || message.includes("url"))) {
    return "This password-reset link is not configured for this website. Please contact support.";
  }
  if (message.includes("network") || message.includes("fetch")) {
    return "Could not reach the authentication service. Check your connection and try again.";
  }
  if (message.includes("invalid email")) {
    return "Enter a valid email address.";
  }
  return error?.message || fallback;
}

export async function getCurrentUser() {
  const client = requireSupabase();
  // getUser() rejects with AuthSessionMissingError for a normal signed-out
  // visitor. Check local/session storage first so anonymous pages stay quiet.
  const { data: sessionData, error: sessionError } = await client.auth.getSession();
  if (sessionError) throw sessionError;
  if (!sessionData.session) return null;

  const { data, error } = await client.auth.getUser();
  if (error) throw error;
  return data.user || null;
}

export async function getCurrentProfile() {
  const client = requireSupabase();
  const user = await getCurrentUser();
  if (!user) return null;
  const { data, error } = await client.from("profiles").select("*").eq("id", user.id).single();
  if (error) throw error;
  return data;
}

export function subscribeToAuthState(callback) {
  if (!isSupabaseConfigured) {
    // Allow public routes to render and ProtectedRoute to settle into its normal
    // signed-out state when a deployment is missing its build-time env vars.
    let active = true;
    queueMicrotask(() => {
      if (active) callback("SIGNED_OUT", null);
    });
    return () => { active = false; };
  }

  const { data } = requireSupabase().auth.onAuthStateChange((event, session) => {
    queueMicrotask(() => callback(event, session));
  });
  return () => data.subscription.unsubscribe();
}
