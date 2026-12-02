import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  Briefcase, Building2, CalendarCheck, ChevronRight, MapPin,
  Paintbrush, Search, ShieldCheck, Sparkles, User, Wrench,
} from "lucide-react";
import LeadForm from "../components/leads/LeadForm";
import { getCurrentUserProfile } from "../lib/roleAccess";

const categories = [
  { name: "Electrician", icon: Sparkles, query: "electrician", color: "bg-amber-50 text-amber-700" },
  { name: "Plumber", icon: Wrench, query: "plumber", color: "bg-blue-50 text-blue-700" },
  { name: "Painter", icon: Paintbrush, query: "painter", color: "bg-orange-50 text-orange-700" },
  { name: "Carpenter", icon: Briefcase, query: "carpenter", color: "bg-stone-100 text-stone-700" },
  { name: "Rajmistri", icon: Building2, query: "rajmistri", color: "bg-yellow-50 text-yellow-800" },
  { name: "General Labour", icon: User, query: "labour", color: "bg-emerald-50 text-emerald-700" },
  { name: "AC & Repair", icon: Wrench, query: "ac technician", color: "bg-cyan-50 text-cyan-700" },
  { name: "Pandit Ji", icon: ShieldCheck, query: "pandit", color: "bg-red-50 text-red-700" },
];

export default function EnhancedHome() {
  const navigate = useNavigate();
  const [name, setName] = useState("");

  useEffect(() => {
    let active = true;
    getCurrentUserProfile()
      .then((profile) => {
        if (active) setName(profile?.name || "");
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  return (
    <>
      <Helmet>
        <title>NEW MARKETPLACE NAME - Trusted Local Workers Powered by Sanskaraa</title>
        <meta name="description" content="Find verified electricians, plumbers, painters, carpenters, Rajmistri, labour teams and contractors in Jharkhand." />
      </Helmet>
      <main className="min-h-screen bg-[#FFF9F2] pb-24 pt-20">
        <section className="mx-auto max-w-6xl px-4 sm:px-6">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#8B1E1E] via-[#A52A2A] to-[#D97706] px-5 py-8 text-white shadow-2xl sm:px-10 sm:py-12">
            <div className="grid items-center gap-8 lg:grid-cols-[1.15fr_.85fr]">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-200">Jharkhand's local services marketplace</p>
                <h1 className="mt-4 max-w-3xl text-3xl font-bold leading-tight sm:text-5xl">
                  {name ? `Namaste, ${name}` : "Find trusted workers"} near you
                </h1>
                <p className="mt-4 max-w-2xl text-sm leading-7 text-orange-50 sm:text-base">
                  Verified skilled workers and contractor teams for repairs, construction, painting and religious services.
                </p>
                <button type="button" onClick={() => navigate("/search")} className="mt-6 flex w-full items-center rounded-2xl bg-white px-4 py-4 text-left text-slate-500 shadow-xl sm:max-w-xl">
                  <Search className="mr-3 h-5 w-5 text-orange-600" />
                  <span className="flex-1">Search electrician, plumber, painter...</span>
                  <ChevronRight className="h-5 w-5" />
                </button>
                <div className="mt-5 flex flex-wrap gap-3 text-xs font-semibold">
                  <span className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-2"><ShieldCheck className="h-4 w-4" /> Verified profiles</span>
                  <span className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-2"><MapPin className="h-4 w-4" /> Local matching</span>
                  <span className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-2"><CalendarCheck className="h-4 w-4" /> Online booking</span>
                </div>
              </div>
              <div className="hidden rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur lg:block">
                <p className="text-sm font-semibold text-amber-100">How it works</p>
                <div className="mt-4 space-y-4">
                  {[
                    ["1", "Choose a service and location"],
                    ["2", "Share work details and preferred time"],
                    ["3", "Admin verifies and assigns a worker"],
                    ["4", "Approve quotation and pay online"],
                  ].map(([number, text]) => (
                    <div key={number} className="flex items-center gap-3 rounded-2xl bg-white/10 p-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-300 font-bold text-red-900">{number}</span>
                      <span className="text-sm font-medium">{text}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>

          <section className="mt-10">
            <div className="mb-5">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-700">Popular services</p>
              <h2 className="mt-1 text-2xl font-bold text-[#7A1A1A]">What work do you need done?</h2>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {categories.map((category) => {
                const Icon = category.icon;
                return (
                  <motion.button key={category.name} type="button" whileHover={{ y: -4 }} onClick={() => navigate(category.name === "Pandit Ji" ? "/panditbooking" : `/search?query=${encodeURIComponent(category.query)}`)} className="rounded-2xl border border-orange-100 bg-white p-4 text-left shadow-sm transition hover:shadow-lg">
                    <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${category.color}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <p className="mt-4 text-sm font-bold text-slate-800">{category.name}</p>
                  </motion.button>
                );
              })}
            </div>
          </section>

          <section className="mt-10 grid gap-5 lg:grid-cols-[1fr_.85fr]">
            <div className="rounded-3xl border border-orange-100 bg-gradient-to-br from-white to-orange-50 p-6 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-700">Need a callback?</p>
              <h2 className="mt-2 text-2xl font-bold text-[#7A1A1A]">Tell us what work you need</h2>
              <p className="mt-3 text-sm leading-6 text-slate-600">Share your requirement and preferred location. Our operations team will help with matching and booking.</p>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {["Individual worker", "Contractor team", "Pandit Ji"].map((item) => (
                  <div key={item} className="rounded-xl border border-orange-100 bg-white px-3 py-3 text-center text-sm font-semibold text-slate-700">{item}</div>
                ))}
              </div>
            </div>
            <LeadForm service="Local Service Booking" title="Request a callback" subtitle="Our team will contact you for matching." className="max-w-full" />
          </section>
        </section>
      </main>
    </>
  );
}
