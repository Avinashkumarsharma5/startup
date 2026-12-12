import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate } from "react-router-dom";
import {
  Briefcase, Building2, CalendarCheck, ChevronRight, HardHat, Home as HomeIcon,
  MapPin, Paintbrush, Search, ShieldCheck, Snowflake, Sparkles, Users, Wrench,
} from "lucide-react";
import LeadForm from "../components/leads/LeadForm";
import { BRAND } from "../config/brand";
import { fetchActiveServiceCategories } from "../modules/services/services.api";
import { getCurrentUserProfile } from "../lib/roleAccess";

const iconMap = {
  sparkles: Sparkles, wrench: Wrench, paint: Paintbrush, briefcase: Briefcase,
  building: Building2, hardhat: HardHat, users: Users, snowflake: Snowflake,
  shield: ShieldCheck, home: HomeIcon,
};

const faqs = [
  ["How can I book a service?", "Choose a category, enter your location and submit a booking request."],
  ["How are workers verified?", "Profiles must complete the operations approval workflow before appearing in approved search results."],
  ["Can I request a quotation?", "Inspection-type bookings can support a quotation when that workflow is available."],
  ["How do I cancel a booking?", "Open My Bookings and use the cancellation action for eligible booking statuses."],
];

export default function Home() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [district, setDistrict] = useState("");
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    let active = true;
    getCurrentUserProfile().then((profile) => {
      if (active) setName(profile?.name || "");
    }).catch(() => {});
    fetchActiveServiceCategories()
      .then((rows) => { if (active) setCategories(rows); })
      .catch(() => { if (active) setCategories([]); });
    return () => { active = false; };
  }, []);

  const submitSearch = (event) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("query", query.trim());
    if (district.trim()) params.set("district", district.trim());
    navigate(`/search${params.toString() ? `?${params}` : ""}`);
  };

  return (
    <>
      <Helmet>
        <title>{BRAND.name} | Trusted Local Services in Jharkhand</title>
        <meta name="description" content={`${BRAND.tagline}. Find local electricians, plumbers, painters, construction teams and Pandit Ji professionals.`} />
        <meta property="og:title" content={`${BRAND.name} - Local Services Marketplace`} />
        <meta property="og:description" content="Find trusted local professionals across Jharkhand." />
      </Helmet>
      <main className="min-h-screen bg-[#FFF9F2] pb-24 pt-20">
        <section className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-[2rem] bg-[#7A1A1A] px-5 py-9 text-white shadow-[0_24px_70px_-35px_rgba(122,26,26,.55)] sm:px-10 sm:py-12 lg:px-14">
            <div className="absolute right-[-8rem] top-[-8rem] h-80 w-80 rounded-full border-[48px] border-white/5" />
            <div className="relative grid items-center gap-10 lg:grid-cols-[1.15fr_.85fr]">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-orange-200">{name ? `Namaste, ${name}` : "Jharkhand's local services marketplace"}</p>
                <h1 className="mt-4 max-w-3xl text-4xl font-black leading-[1.08] sm:text-5xl lg:text-[3.8rem]">Har Zaroorat Ke Liye, Local Experts Ab Aapke Paas</h1>
                <p className="mt-5 max-w-2xl text-base leading-7 text-orange-50 sm:text-lg">Electrician, Plumber, Painter, Construction Workers aur Pandit Ji — apne area mein trusted professionals search karein.</p>
                <form onSubmit={submitSearch} className="mt-7 max-w-2xl rounded-2xl bg-white p-2 shadow-2xl">
                  <div className="grid gap-2 sm:grid-cols-[.75fr_1fr_auto]">
                    <label className="flex min-w-0 items-center gap-2 rounded-xl px-3 py-2">
                      <MapPin className="h-5 w-5 shrink-0 text-orange-600" />
                      <input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="District" className="min-w-0 w-full text-sm text-slate-800 outline-none" />
                    </label>
                    <label className="flex min-w-0 items-center gap-2 border-t border-slate-100 px-3 py-2 sm:border-l sm:border-t-0">
                      <Search className="h-5 w-5 shrink-0 text-orange-600" />
                      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Service or professional" className="min-w-0 w-full text-sm text-slate-800 outline-none" />
                    </label>
                    <button type="submit" className="rounded-xl bg-[#E87524] px-5 py-3 text-sm font-bold text-white shadow-md">Search</button>
                  </div>
                </form>
                <div className="mt-5 flex flex-wrap gap-2 text-xs font-bold">
                  <span className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-2"><ShieldCheck className="h-4 w-4" /> Approved profiles</span>
                  <span className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-2"><MapPin className="h-4 w-4" /> Jharkhand local-first</span>
                </div>
              </div>
              <aside className="hidden rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur lg:block">
                <p className="text-sm font-bold text-orange-200">How it works</p>
                <div className="mt-5 space-y-3">
                  {[["1", "Choose a service"], ["2", "Enter your location"], ["3", "Get matched locally"], ["4", "Complete work and review"]].map(([n, text]) => (
                    <div key={n} className="flex items-center gap-3 rounded-2xl bg-white/10 p-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-300 font-black text-[#7A1A1A]">{n}</span><span className="text-sm font-bold">{text}</span></div>
                  ))}
                </div>
              </aside>
            </div>
          </div>

          <section className="mt-12">
            <div className="flex items-end justify-between gap-4">
              <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-700">Popular services</p><h2 className="mt-2 text-2xl font-black text-slate-900 sm:text-3xl">Kaam ke liye sahi professional</h2></div>
              <button type="button" onClick={() => navigate("/services")} className="hidden text-sm font-bold text-orange-700 sm:block">View all services</button>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {categories.map((category) => {
                const Icon = iconMap[category.icon] || Briefcase;
                const path = category.slug === "pandit" ? "/pandit-booking" : `/services/${encodeURIComponent(category.slug)}?category=${encodeURIComponent(category.name)}`;
                return (
                  <button key={category.slug} type="button" onClick={() => navigate(path)} className="rounded-2xl border border-orange-100 bg-white p-4 text-left shadow-sm transition hover:-translate-y-1 hover:border-orange-200 hover:shadow-lg">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 text-orange-700"><Icon className="h-5 w-5" /></span>
                    <span className="mt-4 block text-sm font-bold text-slate-800">{category.name}</span>
                    <span className="mt-1 block line-clamp-2 text-xs leading-5 text-slate-500">{category.description}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="mt-12 grid gap-5 lg:grid-cols-2">
            <div className="rounded-[2rem] bg-[#4A2418] p-6 text-white sm:p-8">
              <HardHat className="h-8 w-8 text-orange-300" />
              <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-orange-300">Construction</p>
              <h2 className="mt-2 text-3xl font-black">Apna Ghar Banane Ka Sapna, Ab Ek Hi Platform Par</h2>
              <p className="mt-4 max-w-xl text-sm leading-7 text-orange-50">House construction, Rajmistri, labour contractors, site inspection and project estimation.</p>
              <button type="button" onClick={() => navigate("/construction")} className="mt-6 rounded-xl bg-[#E87524] px-5 py-3 text-sm font-bold">Explore Construction Services</button>
            </div>
            <div className="rounded-[2rem] border border-orange-100 bg-white p-6 sm:p-8">
              <ShieldCheck className="h-8 w-8 text-[#7A1A1A]" />
              <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-orange-700">Sanskaraa tradition</p>
              <h2 className="mt-2 text-3xl font-black text-[#7A1A1A]">Pandit Ji ke Saath Har Puja</h2>
              <p className="mt-4 text-sm leading-7 text-slate-600">Griha Pravesh, Satyanarayan Katha, marriage rituals and other puja services.</p>
              <button type="button" onClick={() => navigate("/pandit-booking")} className="mt-6 rounded-xl border border-[#7A1A1A] px-5 py-3 text-sm font-bold text-[#7A1A1A]">Book Pandit Ji</button>
            </div>
          </section>

          <section className="mt-12 rounded-[2rem] border border-orange-100 bg-white p-6 sm:p-8">
            <div className="grid gap-8 lg:grid-cols-[.8fr_1.2fr]">
              <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-700">Become a professional</p><h2 className="mt-2 text-3xl font-black text-slate-900">Apni Skill Ko Banayein Apni Kamai Ka Zariya</h2><p className="mt-3 text-sm leading-7 text-slate-600">Register as an individual worker, contractor or Pandit Ji.</p></div>
              <div className="grid gap-3 sm:grid-cols-3">
                {["Individual Worker", "Contractor", "Pandit Ji"].map((role) => <button key={role} type="button" onClick={() => navigate("/vendor-registration")} className="rounded-2xl bg-orange-50 px-4 py-5 text-sm font-bold text-[#7A1A1A] hover:bg-orange-100">{role}<ChevronRight className="mx-auto mt-3 h-5 w-5" /></button>)}
              </div>
            </div>
          </section>

          <section className="mt-12 grid gap-5 lg:grid-cols-[.65fr_1.35fr]">
            <div className="grid gap-3 sm:grid-cols-2">
              {["Local professionals", "Verified profile workflow", "Transparent quotations", "Customer support"].map((value) => <div key={value} className="flex items-center gap-3 rounded-2xl border border-orange-100 bg-white p-4"><ShieldCheck className="h-5 w-5 text-emerald-600" /><span className="font-bold text-slate-700">{value}</span></div>)}
            </div>
          </section>

          <section className="mt-12">
            <h2 className="text-2xl font-black text-slate-900">Frequently asked questions</h2>
            <div className="mt-5 grid gap-3 md:grid-cols-2">{faqs.map(([question, answer]) => <details key={question} className="rounded-2xl border border-orange-100 bg-white p-5"><summary className="cursor-pointer font-bold text-slate-800">{question}</summary><p className="mt-3 text-sm leading-6 text-slate-600">{answer}</p></details>)}</div>
          </section>

          <LeadForm service="General Home Enquiry" title="Need help choosing a service?" subtitle="Tell us what work you need. Our operations team can help." className="mt-12" />
        </section>
      </main>
    </>
  );
}
