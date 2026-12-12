import React from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate } from "react-router-dom";
import {
  Briefcase, Building2, HardHat, Home, Paintbrush, ShieldCheck,
  Snowflake, Sparkles, Users, Wrench,
} from "lucide-react";
import { SERVICE_CATEGORIES } from "../../config/services";

const icons = {
  sparkles: Sparkles, wrench: Wrench, paint: Paintbrush, briefcase: Briefcase,
  building: Building2, hardhat: HardHat, users: Users, snowflake: Snowflake,
  shield: ShieldCheck, home: Home,
};

export default function AllServicesPage() {
  const navigate = useNavigate();
  return (
    <main className="min-h-screen bg-[#FFF9F2] px-4 pb-28 pt-24 sm:px-6">
      <Helmet>
        <title>Services | Sanskaraa</title>
        <meta name="description" content="Explore local skilled workers and service categories across Jharkhand." />
      </Helmet>
      <div className="mx-auto max-w-6xl">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-700">Local marketplace</p>
        <h1 className="mt-2 text-3xl font-bold text-[#7A1A1A] sm:text-4xl">Choose a service</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">Search approved worker profiles and submit a booking request for your location.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICE_CATEGORIES.map((category) => {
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
                <span className="mt-4 inline-block text-sm font-bold text-orange-700 group-hover:text-[#7A1A1A]">Explore service →</span>
              </button>
            );
          })}
        </div>
      </div>
    </main>
  );
}
