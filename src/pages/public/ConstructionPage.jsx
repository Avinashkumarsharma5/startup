import React from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate } from "react-router-dom";
import { Building2, ClipboardCheck, HardHat, Ruler, Users } from "lucide-react";
import LeadForm from "../../components/leads/LeadForm";
import { CONSTRUCTION_SERVICES } from "../../config/services";

export default function ConstructionPage() {
  const navigate = useNavigate();
  return (
    <main className="min-h-screen bg-[#FFF9F2] pb-28 pt-20">
      <Helmet><title>Construction Services | Sanskaraa</title><meta name="description" content="Plan house construction and find Rajmistri, labour contractors and construction teams in Jharkhand." /></Helmet>
      <section className="bg-[#4A2418] px-4 py-14 text-white sm:px-6 sm:py-20">
        <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[1.2fr_.8fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-300">Construction marketplace</p>
            <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">Apna Ghar Banane Ka Sapna, Ab Ek Hi Platform Par</h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-orange-50">Connect with local teams and submit construction requirements for an operations review.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button type="button" onClick={() => navigate("/search?query=rajmistri")} className="rounded-xl bg-[#E87524] px-5 py-3 text-sm font-bold text-white">Explore construction services</button>
              <button type="button" onClick={() => navigate("/vendor-registration")} className="rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-bold">Register as contractor</button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[HardHat, Building2, Ruler, ClipboardCheck].map((Icon, index) => (
              <div key={index} className="rounded-2xl border border-white/15 bg-white/10 p-5"><Icon className="h-7 w-7 text-orange-300" /><p className="mt-3 text-sm font-semibold">{CONSTRUCTION_SERVICES[index]}</p></div>
            ))}
          </div>
        </div>
      </section>
      <section className="mx-auto mt-10 max-w-6xl px-4 sm:px-6">
        <h2 className="text-2xl font-bold text-[#7A1A1A]">Construction support</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CONSTRUCTION_SERVICES.map((service) => <div key={service} className="flex items-center gap-3 rounded-2xl border border-orange-100 bg-white p-4"><Users className="h-5 w-5 text-orange-600" /><span className="font-semibold text-slate-700">{service}</span></div>)}
        </div>
        <LeadForm service="Construction Project Enquiry" title="Share your construction requirement" subtitle="Our team will review the scope and contact you." className="mt-8" />
      </section>
    </main>
  );
}
