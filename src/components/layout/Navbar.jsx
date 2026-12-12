import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Bell, ChevronDown, LogOut, Menu, Mic, Search, ShieldCheck, UserRound, X } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { signOut, subscribeToAuthState } from "../../lib/supabaseAuth";
import { requireSupabase } from "../../lib/supabase";
import { getCurrentUserProfile, getRoleFromProfile, getVendorApplicationForUser } from "../../lib/roleAccess";
import { BRAND } from "../../config/brand";
import { PUBLIC_NAVIGATION } from "../../config/navigation";

const menuItems = PUBLIC_NAVIGATION;

export default function Navbar({ onMicClick }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileInitial, setProfileInitial] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [profileRole, setProfileRole] = useState("");
  const [profileDestination, setProfileDestination] = useState({ path: "/login", label: "Sign in" });
  const [unreadCount, setUnreadCount] = useState(0);
  const [loggedIn, setLoggedIn] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const unsubscribe = subscribeToAuthState(async (_event, session) => {
      const user = session?.user;
      setLoggedIn(Boolean(user));
      setProfileOpen(false);
      if (!user) {
        setProfileInitial("");
        setIsAdmin(false);
        setProfileRole("");
        setProfileDestination({ path: "/login", label: "Sign in" });
        setUnreadCount(0);
        return;
      }
      try {
        const profile = await getCurrentUserProfile();
        const role = getRoleFromProfile(profile);
        const application = await getVendorApplicationForUser(user.id);
        const applicationStatus = String(application?.status || "").toUpperCase();
        const name = profile?.name || user.user_metadata?.name || user.email || "U";
        setProfileInitial(name.trim().charAt(0).toUpperCase());
        setProfileRole(role);
        setIsAdmin(["ADMIN", "SUPER_ADMIN", "STAFF"].includes(role));
        setProfileDestination(role === "VENDOR" || applicationStatus === "APPROVED"
          ? { path: role === "PANDIT" ? "/dashboard/pandit" : "/dashboard/worker", label: role === "PANDIT" ? "Pandit Dashboard" : "Worker Dashboard" }
          : ["PENDING", "REJECTED"].includes(applicationStatus)
            ? { path: "/vendor-registration", label: "Application Status" }
            : { path: "/userprofile", label: "My Profile" });
      } catch (error) {
        console.error("Failed to read navigation profile:", error);
        setProfileInitial("U");
        setProfileDestination({ path: "/userprofile", label: "My Profile" });
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;
    let channel;
    const unsubscribe = subscribeToAuthState(async (_event, session) => {
      if (channel) {
        await requireSupabase().removeChannel(channel);
        channel = null;
      }
      const user = session?.user;
      if (!user) {
        if (active) setUnreadCount(0);
        return;
      }
      const client = requireSupabase();
      const refreshCount = async () => {
        const { count, error } = await client
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("recipient_id", user.id)
          .eq("is_read", false);
        if (!error && active) setUnreadCount(count || 0);
      };
      await refreshCount();
      channel = client.channel(`navbar-notifications:${user.id}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "notifications", filter: `recipient_id=eq.${user.id}` }, refreshCount)
        .subscribe();
    });
    return () => {
      active = false;
      unsubscribe();
      if (channel) void requireSupabase().removeChannel(channel);
    };
  }, []);

  const handleLogout = async () => {
    try {
      await signOut();
      toast.success("Logged out successfully");
      setProfileOpen(false);
      navigate("/login");
    } catch (error) {
      console.error("Logout failed:", error);
      toast.error("Unable to log out.");
    }
  };

  const closeMobile = () => setMobileOpen(false);

  return (
    <motion.header
      initial={{ y: -36, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
      className="fixed inset-x-0 top-0 z-[60]"
    >
      <nav className="border-b border-white/50 bg-[#FFFDF8]/95 px-3 py-2 shadow-[0_8px_30px_rgba(120,53,15,0.10)] backdrop-blur-xl sm:px-5 lg:px-8">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3">
          <button
            type="button"
            aria-label="Toggle navigation"
            onClick={() => setMobileOpen((open) => !open)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-orange-100 bg-orange-50 text-[#8B1E1E] lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link to="/" className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-orange-100 bg-white shadow-sm">
              <img src={BRAND.logo} alt={BRAND.parentBrand} className="h-8 w-8 object-contain" />
            </div>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[13px] font-extrabold tracking-tight text-[#7A1A1A] sm:text-base">
                {BRAND.name}
              </p>
              <p className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-orange-600 sm:text-[10px]">
                Powered by {BRAND.parentBrand}
              </p>
            </div>
          </Link>

          <div className="hidden items-center gap-1 rounded-2xl bg-[#FFF7EC] p-1 lg:flex">
            {menuItems.map((item) => {
              const active = location.pathname === item.path;
              return (
                <Link
                  key={item.name}
                  to={item.path}
                  className={`rounded-xl px-3 py-2.5 text-sm font-bold transition xl:px-4 ${
                    active ? "bg-white text-[#8B1E1E] shadow-sm" : "text-slate-600 hover:bg-white/70 hover:text-[#8B1E1E]"
                  }`}
                >
                  {item.name}
                </Link>
              );
            })}
          </div>

          <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => navigate("/search")}
              aria-label="Search workers"
              className="hidden h-10 items-center gap-2 rounded-xl border border-orange-100 bg-white px-3 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-orange-300 sm:flex"
            >
              <Search className="h-4 w-4 text-orange-600" />
              <span className="hidden xl:inline">Search workers</span>
            </button>

            {loggedIn && (
              <button
                type="button"
                onClick={() => navigate("/notifications")}
                aria-label="Notifications"
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-orange-100 bg-white text-slate-600 shadow-sm"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onMicClick}
              aria-label="Open voice assistant"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#A52A2A] to-[#D97706] text-white shadow-md"
            >
              <Mic className="h-4 w-4" />
            </button>

            {loggedIn ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((open) => !open)}
                  className="flex h-10 items-center gap-2 rounded-xl border border-orange-100 bg-white px-1.5 pr-2 shadow-sm"
                  aria-expanded={profileOpen}
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#8B1E1E] text-xs font-bold text-white">
                    {profileInitial || <UserRound className="h-4 w-4" />}
                  </span>
                  <ChevronDown className={`hidden h-4 w-4 text-slate-400 transition sm:block ${profileOpen ? "rotate-180" : ""}`} />
                </button>

                <AnimatePresence>
                  {profileOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.98 }}
                      className="absolute right-0 top-[calc(100%+10px)] w-56 overflow-hidden rounded-2xl border border-orange-100 bg-white p-2 shadow-2xl"
                    >
                      <button type="button" onClick={() => { setProfileOpen(false); navigate(profileDestination.path); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-3 text-left text-sm font-semibold text-slate-700 hover:bg-orange-50">
                        <UserRound className="h-4 w-4 text-orange-600" /> {profileDestination.label}
                      </button>
                      {isAdmin && (
                        <>
                          <button type="button" onClick={() => { setProfileOpen(false); navigate("/admin/dashboard"); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-3 text-left text-sm font-semibold text-[#7A1A1A] hover:bg-orange-50">
                            <ShieldCheck className="h-4 w-4" /> Admin Dashboard
                          </button>
                          {["ADMIN", "SUPER_ADMIN"].includes(profileRole) && <button type="button" onClick={() => { setProfileOpen(false); navigate("/admin/vendors"); }} className="w-full rounded-xl px-3 py-3 text-left text-sm font-semibold text-slate-700 hover:bg-orange-50">Vendor Approvals</button>}
                        </>
                      )}
                      <button type="button" onClick={handleLogout} className="flex w-full items-center gap-2 rounded-xl px-3 py-3 text-left text-sm font-semibold text-red-600 hover:bg-red-50">
                        <LogOut className="h-4 w-4" /> Log out
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <button type="button" onClick={() => navigate("/login")} className="hidden h-10 items-center rounded-xl bg-[#7A1A1A] px-4 text-sm font-bold text-white shadow-md sm:flex">
                Sign in
              </button>
            )}
          </div>
        </div>

        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="mx-auto max-w-7xl overflow-hidden lg:hidden"
            >
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-orange-100 pt-3 pb-1">
                {menuItems.map((item) => {
                  const active = location.pathname === item.path;
                  return (
                    <Link
                      key={item.name}
                      to={item.path}
                      onClick={closeMobile}
                      className={`rounded-xl px-3 py-3 text-sm font-bold ${active ? "bg-[#7A1A1A] text-white" : "bg-orange-50 text-slate-700"}`}
                    >
                      {item.name}
                    </Link>
                  );
                })}
                {!loggedIn && (
                  <button type="button" onClick={() => { closeMobile(); navigate("/login"); }} className="rounded-xl bg-[#7A1A1A] px-3 py-3 text-sm font-bold text-white">
                    Sign in
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>
    </motion.header>
  );
}
