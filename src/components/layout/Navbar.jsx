import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Bell, ChevronDown, LogOut, Menu, Search, ShieldCheck, UserRound, X } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { signOut, subscribeToAuthState } from "../../lib/supabaseAuth";
import { requireSupabase } from "../../lib/supabase";
import { getCurrentUserProfile, getRoleFromProfile, getVendorApplicationForUser } from "../../lib/roleAccess";
import { BRAND } from "../../config/brand";
import { PUBLIC_NAVIGATION } from "../../config/navigation";

const menuItems = PUBLIC_NAVIGATION;

export default function Navbar() {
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
      className="fixed inset-x-0 top-0 z-[60] px-2 pt-2 sm:px-4 sm:pt-3"
    >
      <nav className="mx-auto max-w-7xl rounded-2xl border border-white bg-white px-3 py-2 text-[#171717] shadow-[0_14px_38px_-22px_rgba(70,35,35,.28)] sm:rounded-[1.35rem] sm:px-5 lg:px-6">
        <div className="mx-auto flex h-12 items-center justify-between gap-2 sm:h-14 sm:gap-4">
          <button
            type="button"
            aria-label="Toggle navigation"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((open) => !open)}
            className="order-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFF2F2] text-[#171717] transition hover:bg-[#FFE5E6] xl:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link to="/" className="order-1 flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[.95rem] bg-white shadow-sm sm:h-11 sm:w-11">
              <img src={BRAND.logo} alt={BRAND.parentBrand} className="h-7 w-7 object-contain sm:h-8 sm:w-8" />
            </div>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[13px] font-extrabold tracking-[-.02em] text-black sm:text-base">
                {BRAND.name}
              </p>
              <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#F47D84] sm:text-[10px]">
                Powered by {BRAND.parentBrand}
              </p>
            </div>
          </Link>

          <div className="order-2 hidden items-center gap-0.5 xl:flex">
            {menuItems.map((item) => {
              const active = location.pathname === item.path;
              return (
                <Link
                  key={item.name}
                  to={item.path}
                  className={`relative rounded-xl px-3 py-2.5 text-[13px] font-semibold transition 2xl:px-3.5 ${
                    active ? "bg-[#FFE5E6] text-black" : "text-[#514949] hover:bg-[#FFF7F5] hover:text-black"
                  }`}
                >
                  {item.name}
                </Link>
              );
            })}
          </div>

          <div className="order-3 ml-auto flex items-center gap-1.5 sm:gap-2 xl:order-3">
            <button
              type="button"
              onClick={() => navigate("/search")}
              aria-label="Search workers"
              className="hidden h-10 items-center gap-2 rounded-full bg-[#FFF2F2] px-3 text-sm font-semibold text-[#514949] transition hover:bg-[#FFE5E6] sm:flex"
            >
              <Search className="h-4 w-4 text-[#F47D84]" />
              <span className="hidden xl:inline">Search workers</span>
            </button>
            <button
              type="button"
              onClick={() => navigate("/search")}
              aria-label="Search workers"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FFF2F2] text-[#F47D84] transition hover:bg-[#FFE5E6] sm:hidden"
            >
              <Search className="h-4 w-4" />
            </button>

            {loggedIn && (
              <button
                type="button"
                onClick={() => navigate("/notifications")}
                aria-label="Notifications"
                className="relative flex h-10 w-10 items-center justify-center rounded-full bg-[#FFF2F2] text-[#514949] transition hover:bg-[#FFE5E6]"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F47D84] px-1 text-[10px] font-bold text-white">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>
            )}

            {loggedIn ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((open) => !open)}
                  className="flex h-10 items-center gap-2 rounded-full bg-[#FFF2F2] px-1.5 pr-2 transition hover:bg-[#FFE5E6]"
                  aria-expanded={profileOpen}
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-xs font-bold text-[#222222]">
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
                      className="absolute right-0 top-[calc(100%+12px)] w-60 overflow-hidden rounded-2xl border border-[#F3DEDF] bg-white p-2 shadow-[0_20px_50px_-20px_rgba(56,36,95,.35)]"
                    >
                      <button type="button" onClick={() => { setProfileOpen(false); navigate(profileDestination.path); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-3 text-left text-sm font-semibold text-[#5E5555] hover:bg-[#FFF2F2]">
                        <UserRound className="h-4 w-4 text-[#F47D84]" /> {profileDestination.label}
                      </button>
                      {isAdmin && (
                        <>
                          <button type="button" onClick={() => { setProfileOpen(false); navigate("/admin/dashboard"); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-3 text-left text-sm font-semibold text-[#F47D84] hover:bg-[#FFF2F2]">
                            <ShieldCheck className="h-4 w-4" /> Admin Dashboard
                          </button>
                          {["ADMIN", "SUPER_ADMIN"].includes(profileRole) && <button type="button" onClick={() => { setProfileOpen(false); navigate("/admin/vendors"); }} className="w-full rounded-xl px-3 py-3 text-left text-sm font-semibold text-[#5E5555] hover:bg-[#FFF2F2]">Vendor Approvals</button>}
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
              <button type="button" onClick={() => navigate("/login")} className="hidden h-10 items-center rounded-full bg-[#F47D84] px-5 text-sm font-semibold text-black shadow-[0_8px_18px_-10px_rgba(220,90,100,.7)] transition hover:bg-[#F18B90] sm:flex">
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
              className="overflow-hidden xl:hidden"
            >
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[#F2DDDE] pt-3 pb-1 sm:grid-cols-3">
                {menuItems.map((item) => {
                  const active = location.pathname === item.path;
                  return (
                    <Link
                      key={item.name}
                      to={item.path}
                      onClick={closeMobile}
                      className={`rounded-xl px-3 py-3 text-sm font-semibold transition ${active ? "bg-[#FFE5E6] text-black" : "bg-[#FFF7F5] text-[#514949] hover:bg-[#FFE5E6]"}`}
                    >
                      {item.name}
                    </Link>
                  );
                })}
                {!loggedIn && (
                  <button type="button" onClick={() => { closeMobile(); navigate("/login"); }} className="rounded-full bg-[#F47D84] px-3 py-3 text-sm font-semibold text-black sm:col-span-1">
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
