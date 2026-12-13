import React from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Search } from "lucide-react";

export default function ServiceCategoryPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const label = searchParams.get("category") || String(slug || "Service").replaceAll("-", " ");

  return (
    <main className="min-h-screen bg-[#FFF2F2] px-4 pb-28 pt-24 sm:px-6">
      <Helmet><title>{label} | Sanskaraa</title><meta name="description" content={`Find approved ${label} professionals and submit a local booking request.`} /></Helmet>
      <div className="mx-auto max-w-5xl">
        <button type="button" onClick={() => navigate("/services")} className="flex items-center gap-2 text-sm font-bold text-orange-700"><ArrowLeft className="h-4 w-4" /> All services</button>
        <section className="mt-5 overflow-hidden rounded-[2rem] bg-[#171717] px-6 py-8 text-white shadow-xl sm:px-10">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-200">Local service</p>
          <h1 className="mt-2 text-3xl font-bold">{label}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-orange-50">View approved profiles available for your district and submit a booking request.</p>
          <button type="button" onClick={() => navigate(`/search?query=${encodeURIComponent(slug || label)}`)} className="mt-6 flex w-full max-w-md items-center rounded-2xl bg-white px-4 py-3.5 text-left font-semibold text-slate-500 sm:w-auto">
            <Search className="mr-3 h-5 w-5 text-orange-600" />
            Find {label} professionals
          </button>
        </section>
      </div>
    </main>
  );
}
