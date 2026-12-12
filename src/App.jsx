import React, { lazy, Suspense, useEffect, useState } from "react";
import { Routes, Route, useLocation, useNavigate, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";

import MobileNumber from "./components/auth/mno";
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";
import BottomNavbar from "./components/layout/BottomNavbar";

import Home from "./pages/Home";
import Auth from "./components/auth/Auth";
import BookingsPage from "./pages/BookingsPage";
import UserProfile from "./pages/UserProfile";
import VoiceAssistant from "./pages/VoiceAssistant";
import SearchPage from "./pages/SearchPage";
import PanditBooking from "./pages/PanditBooking";
import ServiceProviderProfile from "./pages/ServiceProviderProfile";
import VendorRegistration from "./components/layout/VendorRegistration";
import SanskaraaNotifications from "./pages/Notification";
import ForgetPassword from "./pages/ForgetPassword";
import ResetPassword from "./pages/ResetPassword";
import SupportCenter from "./pages/SupportCenter";
import SanskaraaLoader from "./components/layout/SanskaraaLoader";
import AdminLeads from "./pages/AdminLeads";
import AdminVendors from "./pages/AdminVendors";
import AdminDashboard from "./pages/AdminDashboard";
import AdminBookings from "./pages/AdminBookings";
const AdminAnalytics = lazy(() => import("./pages/AdminAnalytics"));
import AdminUsers from "./pages/AdminUsers";
import AdminSupport from "./pages/AdminSupport";
import AllServicesPage from "./pages/public/AllServicesPage";
import ServiceCategoryPage from "./pages/public/ServiceCategoryPage";
import ConstructionPage from "./pages/public/ConstructionPage";
import InfoPage from "./pages/public/InfoPage";
import AdminServices from "./pages/AdminServices";
import ContractorDashboard from "./pages/ContractorDashboard";
import CustomerDashboard from "./pages/dashboards/CustomerDashboard";
import WorkerDashboard from "./pages/dashboards/WorkerDashboard";
import PanditDashboard from "./pages/dashboards/PanditDashboard";
import FinanceDashboard from "./pages/dashboards/FinanceDashboard";
import ContentDashboard from "./pages/dashboards/ContentDashboard";
import { getOrCreateUserProfile } from "./lib/profile";
import { subscribeToAuthState } from "./lib/supabaseAuth";
import { isSupabaseConfigured } from "./lib/supabase";
import {
  getCurrentUserProfile,
  getRoleFromProfile,
  getVendorApplicationForUser,
  isVendorRole,
  ROLE,
} from "./lib/roleAccess";

function ProtectedRoute({
  children,
  allowRoles = null,
  requireVendorApproved = false,
  redirectTo = "/login",
}) {
  const navigate = useNavigate();
  const [isAuthorized, setIsAuthorized] = useState(null);

  useEffect(() => {
    let active = true;

    const unsubscribe = subscribeToAuthState(async (_event, session) => {
      const user = session?.user;
      if (!user) {
        if (active) {
          setIsAuthorized(false);
          navigate(redirectTo, { replace: true });
        }
        return;
      }

      try {
        const profile = (await getCurrentUserProfile()) || (await getOrCreateUserProfile(user));
        const role = getRoleFromProfile(profile);
        const application = await getVendorApplicationForUser(user.id);
        const vendorStatus = String(application?.status || profile?.vendorApplicationStatus || "").toUpperCase();
        const roleAllowed = !allowRoles || allowRoles.includes(role);
        const vendorAllowed = !requireVendorApproved || (isVendorRole(role) && vendorStatus === "APPROVED");
        const allowed = roleAllowed && vendorAllowed;

        if (active) {
          setIsAuthorized(allowed);
          if (!allowed) {
            const redirect = role === ROLE.ADMIN || role === ROLE.SUPER_ADMIN || role === ROLE.STAFF
              ? "/admin/dashboard"
              : role === ROLE.VENDOR
                ? "/vendor-registration"
                : "/";
            navigate(redirect, { replace: true });
          }
        }
      } catch (error) {
        console.error("Access check failed:", error);
        if (active) {
          setIsAuthorized(false);
          navigate(redirectTo, { replace: true });
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [allowRoles, navigate, redirectTo, requireVendorApproved]);

  if (isAuthorized === null) return <SanskaraaLoader />;
  return isAuthorized ? children : null;
}

export default function App() {
  const location = useLocation();

  const [micOpen, setMicOpen] = useState(false);
  const [showLoader, setShowLoader] = useState(true);
  const [authChecked, setAuthChecked] = useState(false);
  const navigate = useNavigate();

  // 🔥 Show loader only once on app load
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowLoader(false);
    }, 2500); // loader duration

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const normalizePath = (path) => path.toLowerCase().replace(/\/+$/, "") || "/";
    const publicRoutes = new Set([
      "/",
      "/auth",
      "/login",
      "/signup",
      "/forget-password",
      "/reset-password",
      "/contact",
      "/contactpage",
      "/search",
      "/services",
      "/construction",
      "/about",
      "/faq",
      "/help",
      "/privacy",
      "/terms",
      "/refund-policy",
      "/panditbooking",
      "/pandit-booking",
      "/vendor-registration",
      "/service-provider/profile",
    ]);

    const unsubscribe = subscribeToAuthState(async (_event, session) => {
      const user = session?.user;
      try {
        const currentPath = normalizePath(location.pathname);
        const isPublicRoute = publicRoutes.has(currentPath)
          || currentPath.startsWith("/services/")
          || currentPath.startsWith("/privacy/")
          || currentPath.startsWith("/terms/")
          || currentPath.startsWith("/refund-policy/");

        if (!user && !isPublicRoute) {
          navigate("/login", { replace: true });
          return;
        }

        if (user) {
          const profile = await getOrCreateUserProfile(user);
          if (
            !profile.phone &&
            !isPublicRoute &&
            currentPath !== "/mobile"
          ) {
            navigate("/mobile", { replace: true });
          }
        }
      } catch (error) {
        console.error("Authentication check failed:", error);
        const currentPath = normalizePath(location.pathname);
        if (!publicRoutes.has(currentPath)
          && !currentPath.startsWith("/services/")
          && !currentPath.startsWith("/privacy/")
          && !currentPath.startsWith("/terms/")
          && !currentPath.startsWith("/refund-policy/")) {
          navigate("/login", { replace: true });
        }
      } finally {
        setAuthChecked(true);
      }
    });
    return () => unsubscribe();
  }, [location.pathname, navigate]);

  // Pages where navbar & footer should NOT appear
  const noLayoutRoutes = [
    "/auth",
    "/login",
    "/signup",
     "/mobile",   
    "/forget-password",
    "/reset-password",
    "/vendor-registration",
    "/service-provider/profile",
  ];

  const hideLayout = noLayoutRoutes.includes(
    location.pathname.toLowerCase()
  );

  const handleMicClick = () => setMicOpen(true);
  const handleMicClose = () => setMicOpen(false);

  // 🔥 Loader Overlay (Top Priority)
  if (showLoader || !authChecked) {
    return <SanskaraaLoader />;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Toaster position="top-right" />

      {!isSupabaseConfigured && (
        <div role="alert" className="border-b border-amber-300 bg-amber-50 px-4 py-3 text-center text-sm text-amber-950">
          Sign-in and saved bookings are temporarily unavailable because this deployment is missing its Supabase configuration.
        </div>
      )}

      {!hideLayout && <Navbar onMicClick={handleMicClick} />}

      <main className="flex-grow relative">
        <Routes>
          <Route path="/" element={<Home />} />

          {/* Auth */}
          <Route path="/auth" element={<Auth />} />
          <Route path="/login" element={<Auth />} />
          <Route path="/signup" element={<Auth />} />
          <Route path="/forget-password" element={<ForgetPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          {/* Pages */}
          <Route path="/bookingspage" element={<BookingsPage />} />
          <Route path="/dashboard" element={<ProtectedRoute allowRoles={[ROLE.CUSTOMER, ROLE.VENDOR, ROLE.ADMIN, ROLE.SUPER_ADMIN, ROLE.STAFF]}><UserProfile /></ProtectedRoute>} />
          <Route path="/dashboard/customer" element={<ProtectedRoute allowRoles={[ROLE.CUSTOMER]}><CustomerDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/worker" element={<ProtectedRoute allowRoles={[ROLE.VENDOR]} requireVendorApproved><WorkerDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/pandit" element={<ProtectedRoute allowRoles={[ROLE.PANDIT]} requireVendorApproved><PanditDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/contractor" element={<ProtectedRoute allowRoles={[ROLE.VENDOR]} requireVendorApproved><ContractorDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/support" element={<ProtectedRoute allowRoles={[ROLE.STAFF, ROLE.SUPPORT, ROLE.ADMIN, ROLE.SUPER_ADMIN]}><AdminSupport /></ProtectedRoute>} />
          <Route path="/dashboard/finance" element={<ProtectedRoute allowRoles={[ROLE.FINANCE, ROLE.ADMIN, ROLE.SUPER_ADMIN]}><FinanceDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/content" element={<ProtectedRoute allowRoles={[ROLE.CONTENT_MANAGER, ROLE.ADMIN, ROLE.SUPER_ADMIN]}><ContentDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/admin" element={<ProtectedRoute allowRoles={[ROLE.ADMIN, ROLE.SUPER_ADMIN, ROLE.STAFF]}><AdminDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/super-admin" element={<ProtectedRoute allowRoles={[ROLE.SUPER_ADMIN]}><AdminUsers /></ProtectedRoute>} />
          <Route path="/customer/dashboard" element={<Navigate to="/dashboard/customer" replace />} />
          <Route path="/vendor/dashboard" element={<ProtectedRoute allowRoles={[ROLE.VENDOR, ROLE.PANDIT]} requireVendorApproved><ServiceProviderProfile /></ProtectedRoute>} />
          <Route path="/contractor/dashboard" element={<ProtectedRoute allowRoles={[ROLE.VENDOR]} requireVendorApproved><ContractorDashboard /></ProtectedRoute>} />
          <Route path="/mobile" element={<MobileNumber />} />
          <Route path="/userprofile" element={<ProtectedRoute allowRoles={[ROLE.CUSTOMER, ROLE.VENDOR, ROLE.ADMIN, ROLE.SUPER_ADMIN, ROLE.STAFF]}><UserProfile /></ProtectedRoute>} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/services" element={<AllServicesPage />} />
          <Route path="/services/:slug" element={<ServiceCategoryPage />} />
          <Route path="/construction" element={<ConstructionPage />} />
          <Route path="/about" element={<InfoPage page="about" />} />
          <Route path="/faq" element={<InfoPage page="faq" />} />
          <Route path="/help" element={<InfoPage page="help" />} />
          <Route path="/privacy" element={<InfoPage page="privacy" />} />
          <Route path="/terms" element={<InfoPage page="terms" />} />
          <Route path="/refund-policy" element={<InfoPage page="refund" />} />
          <Route path="/panditbooking" element={<PanditBooking />} />
          <Route path="/pandit-booking" element={<PanditBooking />} />
          <Route path="/admin/leads" element={<ProtectedRoute allowRoles={[ROLE.ADMIN, ROLE.SUPER_ADMIN, ROLE.STAFF]}><AdminLeads /></ProtectedRoute>} />
          <Route path="/admin/dashboard" element={<ProtectedRoute allowRoles={[ROLE.ADMIN, ROLE.SUPER_ADMIN, ROLE.STAFF]}><AdminDashboard /></ProtectedRoute>} />
          <Route path="/admin/bookings" element={<ProtectedRoute allowRoles={[ROLE.ADMIN, ROLE.SUPER_ADMIN]}><AdminBookings /></ProtectedRoute>} />
          <Route path="/admin/users" element={<ProtectedRoute allowRoles={[ROLE.SUPER_ADMIN]}><AdminUsers /></ProtectedRoute>} />
          <Route path="/admin/support" element={<ProtectedRoute allowRoles={[ROLE.ADMIN, ROLE.SUPER_ADMIN, ROLE.STAFF]}><AdminSupport /></ProtectedRoute>} />
          <Route path="/AdminLeads" element={<ProtectedRoute allowRoles={[ROLE.ADMIN, ROLE.SUPER_ADMIN, ROLE.STAFF]}><AdminLeads /></ProtectedRoute>} />
          <Route path="/admin/vendors" element={<ProtectedRoute allowRoles={[ROLE.ADMIN, ROLE.SUPER_ADMIN]}><AdminVendors /></ProtectedRoute>} />
          <Route path="/admin/services" element={<ProtectedRoute allowRoles={[ROLE.ADMIN, ROLE.SUPER_ADMIN]}><AdminServices /></ProtectedRoute>} />
          <Route path="/AdminVendors" element={<ProtectedRoute allowRoles={[ROLE.ADMIN, ROLE.SUPER_ADMIN]}><AdminVendors /></ProtectedRoute>} />
          <Route path="/admin/analytics" element={<ProtectedRoute allowRoles={[ROLE.ADMIN, ROLE.SUPER_ADMIN]}><Suspense fallback={<div className="min-h-screen bg-[#FFF9F2] p-8 text-slate-700">Loading analytics...</div>}><AdminAnalytics /></Suspense></ProtectedRoute>} />
          <Route
            path="/service-provider/profile"
            element={<ProtectedRoute allowRoles={[ROLE.VENDOR, ROLE.PANDIT]} requireVendorApproved><ServiceProviderProfile /></ProtectedRoute>}
          />
          <Route path="/contact" element={<SupportCenter />} />
          <Route path="/contactpage" element={<SupportCenter />} />
          <Route path="/ContactPage" element={<SupportCenter />} />
          <Route
            path="/vendor-registration"
            element={<ProtectedRoute allowRoles={[ROLE.CUSTOMER, ROLE.VENDOR]}><VendorRegistration /></ProtectedRoute>}
          />
          <Route
            path="/notifications"
            element={<ProtectedRoute><SanskaraaNotifications /></ProtectedRoute>}
          />
          <Route path="/sanskaraashopapp" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>

        {/* Voice Assistant */}
        {micOpen && <VoiceAssistant onClose={handleMicClose} />}
      </main>

      {!hideLayout && <BottomNavbar />}
      {!hideLayout && <Footer />}
    </div>
  );
}
