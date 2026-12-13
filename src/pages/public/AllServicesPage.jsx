import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate } from "react-router-dom";
import {
  Briefcase, Building2, HardHat, Home, Paintbrush, ShieldCheck,
  Snowflake, Sparkles, Users, Wrench,
} from "lucide-react";
import { fetchActiveServiceCategories } from "../../modules/services/services.api";

const icons = {
  sparkles: Sparkles, wrench: Wrench, paint: Paintbrush, briefcase: Briefcase,
  building: Building2, hardhat: HardHat, users: Users, snowflake: Snowflake,
  shield: ShieldCheck, home: Home,
};

export default function AllServicesPage() {
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  useEffect(() => {
    let active = true;
    fetchActiveServiceCategories()
      .then((rows) => { if (active) setCategories(rows); })
      .catch((error) => { if (active) setLoadError(error.message || "Service categories could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return (
    <main className="min-h-screen bg-[#FFF2F2] px-4 pb-28 pt-24 sm:px-6">
      <Helmet>
        <title>Services | Sanskaraa</title>
        <meta name="description" content="Explore local skilled workers and service categories across Jharkhand." />
      </Helmet>
      <div className="mx-auto max-w-6xl">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-700">Local marketplace</p>
        <h1 className="mt-2 text-3xl font-bold text-[#171717] sm:text-4xl">Choose a service</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">Search approved worker profiles and submit a booking request for your location.</p>
        {loading ? (
          <p className="mt-8 rounded-2xl border border-orange-100 bg-white p-6 text-sm text-slate-500">Loading service categories...</p>
        ) : loadError ? (
          <p role="alert" className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">Database service categories are unavailable: {loadError}</p>
        ) : categories.length === 0 ? (
          <p className="mt-8 rounded-2xl border border-dashed border-orange-200 bg-white p-8 text-center text-sm text-slate-600">No active service categories are available.</p>
        ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => {
            const Icon = icons[category.icon] || Briefcase;
            return (
              <button
                key={category.slug}
                type="button"
                onClick={() => navigate(category.slug === "pandit" ? "/pandit-booking" : `/services/${encodeURIComponent(category.slug)}?category=${encodeURIComponent(category.name)}`)}
                className="group rounded-3xl border border-orange-100 bg-white p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-orange-200 hover:shadow-lg"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-orange-700"><Icon className="h-6 w-6" /></span>
                <h2 className="mt-5 text-lg font-bold text-slate-900">{category.name}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">{category.description}</p>
                <span className="mt-4 inline-block text-sm font-bold text-orange-700 group-hover:text-[#171717]">Explore service →</span>
              </button>
            );
          })}
        </div>
        )}
      </div>
    </main>
  );
}
