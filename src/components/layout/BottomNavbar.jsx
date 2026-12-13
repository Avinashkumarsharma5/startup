import React, { useEffect, useMemo, useState } from "react";
import { Home as HomeIcon, Search, Package, Bookmark, Menu } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { signOut, subscribeToAuthState } from "../../lib/supabaseAuth";
import { getCurrentUserProfile, getMoreMenuItems, getVendorApplicationForUser, getRoleFromProfile } from "../../lib/roleAccess";
import toast from "react-hot-toast";

export default function BottomNavbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [showMore, setShowMore] = useState(false);
  const [profile, setProfile] = useState(null);
  const [vendorApplication, setVendorApplication] = useState(null);

  useEffect(() => {
    const unsubscribe = subscribeToAuthState(async (_event, session) => {
      const user = session?.user;
      if (!user) {
        setProfile(null);
        setVendorApplication(null);
        return;
      }

      try {
        const userProfile = await getCurrentUserProfile();
        if (!userProfile?.role) throw new Error("Your account role could not be loaded.");
        const application = await getVendorApplicationForUser(user.id);
        setProfile(userProfile);
        setVendorApplication(application);
      } catch (error) {
        console.error("Unable to load navigation role:", error);
        setProfile(null);
        setVendorApplication(null);
      }
    });

    return () => unsubscribe();
  }, [location.pathname]);

  const handleLogout = async () => {
    try {
      await signOut();
      setShowMore(false);
      toast.success("Logged out successfully");
      navigate("/login", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
      toast.error("Could not log out. Please try again.");
    }
  };

  const navItems = [
    { name: "Home", path: "/", icon: HomeIcon },
    { name: "Workers", path: "/search", icon: Search },
    { name: "Bookings", path: "/bookingspage", icon: Bookmark },
    { name: "Join", path: "/vendor-registration", icon: Package },
  ];

  const moreItems = useMemo(
    () => getMoreMenuItems({ profile, vendorApplication, logoutAction: handleLogout }),
    [profile, vendorApplication]
  );

  return (
    <>
      <div className="fixed bottom-0 left-0 right-0 z-50 rounded-t-2xl border-t border-[#F2DDDE] bg-white/95 px-3 py-2 shadow-[0_-8px_24px_rgba(70,35,35,.1)] backdrop-blur-xl sm:px-4 sm:py-3 lg:px-6">
        <div className="mx-auto flex max-w-4xl items-center justify-around">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.name}
                to={item.path}
                className={`flex flex-col items-center transition-all duration-200 min-w-0 flex-1 ${
                  isActive ? "scale-105 text-[#E66B74]" : "text-[#756B6B] hover:scale-105 hover:text-black"
                }`}
              >
                <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                <span className="text-xs sm:text-xs mt-1 truncate">{item.name}</span>
              </Link>
            );
          })}

          <button
            onClick={() => setShowMore(!showMore)}
            className="flex min-w-0 flex-1 flex-col items-center text-[#756B6B] transition-all duration-200 hover:scale-105 hover:text-black"
          >
            <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
            <span className="text-xs sm:text-xs mt-1 truncate">More</span>
          </button>
        </div>
      </div>

      {showMore && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#24173B]/45" onClick={() => setShowMore(false)}>
          <div className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2">
              <h2 className="mb-4 text-center text-lg font-semibold text-[#171717]">
                {profile ? "Quick Access" : "More"}
              </h2>
              <div className="space-y-2">
                {moreItems.map((item) =>
                  item.action ? (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        setShowMore(false);
                        item.action();
                      }}
                      className="w-full rounded-xl border border-[#FFE1DC] bg-[#FFF2EF] px-3 py-3 text-left text-sm font-semibold text-[#C94F47]"
                    >
                      {item.label}
                    </button>
                  ) : (
                    <Link
                      key={item.label}
                      to={item.to}
                      onClick={() => setShowMore(false)}
                      className="block rounded-xl border border-[#F2DDDE] bg-[#FFF2F2] px-3 py-3 text-sm font-semibold text-[#171717]"
                    >
                      {item.label}
                    </Link>
                  )
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
