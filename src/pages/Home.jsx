import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight, BadgeCheck, Briefcase, Building2, CalendarCheck, ChevronRight,
  HardHat, Home as HomeIcon, MapPin, Paintbrush, Search, ShieldCheck,
  Snowflake, Sparkles, Users, Wrench,
} from "lucide-react";
import LeadForm from "../components/leads/LeadForm";
import { BRAND } from "../config/brand";
import { SERVICE_CATEGORIES } from "../config/services";
import { fetchActiveServiceCategories } from "../modules/services/services.api";
import { getCurrentUserProfile } from "../lib/roleAccess";

const iconMap = {
  sparkles: Sparkles, wrench: Wrench, paint: Paintbrush, briefcase: Briefcase,
  building: Building2, hardhat: HardHat, users: Users, snowflake: Snowflake,
  shield: ShieldCheck, home: HomeIcon,
};

const serviceCardColors = [
  "bg-[#FFE99A]",
  "bg-[#FF969B]",
  "bg-[#A8C5F5]",
  "bg-[#91E3ED]",
  "bg-[#FFF0B0]",
  "bg-[#FFD4C8]",
];

const faqs = [
  ["How do I book a service?", "Find the service you need, share your location and send a booking request. We’ll help connect you with a local professional."],
  ["How are professionals verified?", "Professionals complete a profile and approval process before appearing in approved search results."],
  ["Can I get a quote before booking?", "Share the details of your work and our team can help you connect for an inspection or quotation."],
  ["What areas do you serve?", "Sanskaraa is focused on Jharkhand, helping customers discover skilled professionals in their local area."],
];

export default function Home() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [district, setDistrict] = useState("");
  const [categories, setCategories] = useState(SERVICE_CATEGORIES.slice(0, 8));

  useEffect(() => {
    let active = true;
    getCurrentUserProfile().then((profile) => {
      if (active) setName(profile?.name || "");
    }).catch(() => {});
    fetchActiveServiceCategories()
      .then((rows) => { if (active && rows?.length) setCategories(rows); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const submitSearch = (event) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("query", query.trim());
    if (district.trim()) params.set("district", district.trim());
    navigate(`/search${params.toString() ? `?${params}` : ""}`);
  };

  const openCategory = (category) => {
    navigate(category.slug === "pandit"
      ? "/pandit-booking"
      : `/services/${encodeURIComponent(category.slug)}?category=${encodeURIComponent(category.name)}`);
  };

  return (
    <>
      <Helmet>
        <title>{BRAND.name} | Trusted Local Services in Jharkhand</title>
        <meta name="description" content={`${BRAND.tagline}. Find trusted local electricians, plumbers, painters, construction teams and Pandit Ji professionals.`} />
        <meta property="og:title" content={`${BRAND.name} - Local Services Marketplace`} />
        <meta property="og:description" content="Find trusted local professionals across Jharkhand." />
      </Helmet>

      <main className="min-h-screen overflow-hidden pb-24 pt-24 text-[#171717] sm:pt-28">
        <section className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
          <div className="rounded-[1.7rem] border border-white bg-white px-5 pb-5 pt-10 shadow-[0_24px_70px_-44px_rgba(80,40,44,.3)] sm:rounded-[2.4rem] sm:px-10 sm:pt-14 lg:px-14 lg:pt-16">
            <div className="mx-auto max-w-4xl text-center">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#FFF1B6] px-4 py-2 text-[11px] font-semibold tracking-wide text-[#222]">
                <Sparkles className="h-4 w-4" /> Jharkhand’s local service marketplace
              </span>
              <h1 className="mt-6 font-heading text-[3.1rem] font-normal leading-[.98] tracking-[-.045em] text-black sm:text-7xl lg:text-[6.4rem]">
                Good work starts
                <span className="block text-[#F47D84]">right here.</span>
              </h1>
              <p className="mx-auto mt-5 max-w-2xl text-sm leading-6 text-[#514949] sm:mt-6 sm:text-base sm:leading-7">
                {name ? `Namaste, ${name.split(" ")[0]}. ` : ""}
                Find trusted local experts for everything from home repairs to life’s special moments.
              </p>

              <form onSubmit={submitSearch} className="mx-auto mt-7 max-w-2xl rounded-[1.2rem] border border-[#292323] bg-white p-2 text-left sm:mt-8 sm:rounded-full sm:p-1.5">
                <div className="grid gap-1 sm:grid-cols-[.8fr_1.2fr_auto] sm:items-center">
                  <label className="flex min-w-0 items-center gap-2 rounded-full px-3 py-2.5">
                    <MapPin className="h-4 w-4 shrink-0 text-[#F47D84]" />
                    <input
                      value={district}
                      onChange={(event) => setDistrict(event.target.value)}
                      placeholder="Enter location"
                      aria-label="Your district"
                      className="min-w-0 w-full bg-transparent text-xs text-[#171717] outline-none placeholder:text-[#8A8080]"
                    />
                  </label>
                  <label className="flex min-w-0 items-center gap-2 rounded-full border-t border-[#EEE8E8] px-3 py-2.5 sm:border-l sm:border-t-0 sm:pl-4">
                    <Briefcase className="h-4 w-4 shrink-0 text-[#F47D84]" />
                    <input
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="Enter service"
                      aria-label="Service or professional"
                      className="min-w-0 w-full bg-transparent text-xs text-[#171717] outline-none placeholder:text-[#8A8080]"
                    />
                  </label>
                  <button type="submit" aria-label="Search services" className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#F47D84] px-6 text-xs font-semibold text-black transition hover:bg-[#F18B90] sm:w-12 sm:px-0">
                    <Search className="h-4 w-4" /><span className="sm:hidden">Find a pro</span>
                  </button>
                </div>
              </form>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] font-medium text-[#514949]">
                <span className="inline-flex items-center gap-1.5"><BadgeCheck className="h-4 w-4 text-[#F47D84]" /> Reviewed professionals</span>
                <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-[#F47D84]" /> Local to your area</span>
                <span className="inline-flex items-center gap-1.5"><CalendarCheck className="h-4 w-4 text-[#F47D84]" /> Easy to request</span>
              </div>
            </div>

            <div className="mx-auto mt-10 grid max-w-5xl grid-cols-2 gap-3 sm:mt-12 sm:grid-cols-4 sm:gap-4">
              {categories.slice(0, 3).map((category, index) => {
                const Icon = iconMap[category.icon] || Briefcase;
                return (
                  <button
                    key={category.slug}
                    type="button"
                    onClick={() => openCategory(category)}
                    className={`group relative flex min-h-36 flex-col justify-between overflow-hidden rounded-2xl p-4 text-left text-black transition hover:-translate-y-1 hover:shadow-lg sm:min-h-40 sm:p-5 ${serviceCardColors[index]}`}
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-full border border-black/20"><Icon className="h-5 w-5" /></span>
                    <span>
                      <span className="block text-sm font-bold">{category.name}</span>
                      <span className="mt-1 block line-clamp-2 text-[10px] leading-4 text-black/75">{category.description}</span>
                    </span>
                    <span className="absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full border border-black/20 transition group-hover:bg-black group-hover:text-white"><ArrowRight className="h-3.5 w-3.5" /></span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => navigate("/vendor-registration")}
                className="group flex min-h-36 flex-col justify-between rounded-2xl bg-[#91E3ED] p-4 text-left text-black transition hover:-translate-y-1 hover:shadow-lg sm:min-h-40 sm:p-5"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-black/20"><Users className="h-5 w-5" /></span>
                <span><span className="block text-sm font-bold">Grow with us</span><span className="mt-1 block text-[10px] leading-4">Join as a service professional</span></span>
                <span className="flex h-7 w-7 items-center justify-center self-end rounded-full border border-black/20 transition group-hover:bg-black group-hover:text-white"><ArrowRight className="h-3.5 w-3.5" /></span>
              </button>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 sm:pt-20 lg:px-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[.18em] text-[#C65F67]">Explore services</p>
              <h2 className="mt-2 font-heading text-3xl font-normal leading-tight text-black sm:text-5xl">What can we help with?</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#514949]">Good people for the everyday jobs and the big moments.</p>
            </div>
            <button type="button" onClick={() => navigate("/services")} className="hidden items-center gap-2 rounded-full bg-black px-5 py-3 text-xs font-semibold text-white transition hover:bg-[#333] sm:flex">
              All services <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {categories.map((category, index) => {
              const Icon = iconMap[category.icon] || Briefcase;
              return (
                <button
                  key={category.slug}
                  type="button"
                  onClick={() => openCategory(category)}
                  className={`group flex min-h-44 flex-col items-start justify-between rounded-2xl border border-black/10 p-4 text-left transition hover:-translate-y-1 hover:shadow-xl sm:min-h-48 sm:p-5 ${serviceCardColors[index % serviceCardColors.length]}`}
                >
                  <span className="flex w-full items-start justify-between">
                    <Icon className="h-9 w-9 stroke-[1.6]" />
                    <span className="flex h-7 w-7 items-center justify-center rounded-full border border-black/25 transition group-hover:bg-black group-hover:text-white"><ArrowRight className="h-3.5 w-3.5" /></span>
                  </span>
                  <span><span className="block text-sm font-bold text-black sm:text-base">{category.name}</span><span className="mt-1.5 block text-[11px] leading-5 text-black/75">{category.description}</span></span>
                </button>
              );
            })}
          </div>
          <button type="button" onClick={() => navigate("/services")} className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-black py-3 text-xs font-semibold text-white sm:hidden">
            Explore all services <ArrowRight className="h-4 w-4" />
          </button>
        </section>

        <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 sm:pt-20 lg:px-8">
          <div className="grid gap-4 lg:grid-cols-3">
            <article className="flex min-h-72 flex-col items-start justify-between rounded-3xl bg-[#FF969B] p-6 sm:p-8">
              <span className="flex h-12 w-12 items-center justify-center rounded-full border border-black/25"><HardHat className="h-6 w-6" /></span>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[.16em]">For your home & beyond</p>
                <h2 className="mt-3 font-heading text-3xl leading-tight text-black sm:text-4xl">Big plans? Let’s build them.</h2>
                <p className="mt-3 max-w-md text-xs leading-5 text-black/75">Find construction teams, contractors and skilled workers for your project.</p>
                <button type="button" onClick={() => navigate("/construction")} className="mt-5 inline-flex items-center gap-2 rounded-full bg-black px-5 py-3 text-xs font-semibold text-white transition hover:bg-[#333]">Explore construction <ArrowRight className="h-4 w-4" /></button>
              </div>
            </article>
            <article className="flex min-h-72 flex-col items-start justify-between rounded-3xl bg-[#FFE99A] p-6 sm:p-8">
              <span className="flex h-12 w-12 items-center justify-center rounded-full border border-black/25"><Sparkles className="h-6 w-6" /></span>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[.16em]">Life’s special moments</p>
                <h2 className="mt-3 font-heading text-3xl leading-tight text-black sm:text-4xl">Make room for tradition.</h2>
                <p className="mt-3 max-w-md text-xs leading-5 text-black/75">Find a Pandit Ji for puja, griha pravesh, weddings and more.</p>
                <button type="button" onClick={() => navigate("/pandit-booking")} className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-xs font-semibold text-black transition hover:bg-[#FFF8E0]">Find a Pandit Ji <ArrowRight className="h-4 w-4" /></button>
              </div>
            </article>
            <article className="flex min-h-72 flex-col items-start justify-between rounded-3xl bg-[#A8C5F5] p-6 sm:p-8">
              <span className="flex h-12 w-12 items-center justify-center rounded-full border border-black/25"><Briefcase className="h-6 w-6" /></span>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[.16em]">Your skill, your future</p>
                <h2 className="mt-3 font-heading text-3xl leading-tight text-black sm:text-4xl">Good at what you do?</h2>
                <p className="mt-3 max-w-md text-xs leading-5 text-black/75">Join our community and meet more customers in your area.</p>
                <button type="button" onClick={() => navigate("/vendor-registration")} className="mt-5 inline-flex items-center gap-2 rounded-full bg-black px-5 py-3 text-xs font-semibold text-white transition hover:bg-[#333]">Become a professional <ArrowRight className="h-4 w-4" /></button>
              </div>
            </article>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 sm:pt-20 lg:px-8">
          <div className="rounded-3xl bg-white p-6 shadow-[0_20px_60px_-48px_rgba(80,40,44,.35)] sm:p-10">
            <div className="text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[.18em] text-[#C65F67]">Getting started</p>
              <h2 className="mt-2 font-heading text-3xl text-black sm:text-5xl">A few steps to get it done.</h2>
            </div>
            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {[
                [Search, "Tell us what you need", "Choose a service and share a few details.", "01", "bg-[#FFE99A]"],
                [MapPin, "Find help nearby", "Discover professionals serving your area.", "02", "bg-[#FF969B]"],
                [CalendarCheck, "Get your work moving", "Connect, discuss the details and get started.", "03", "bg-[#91E3ED]"],
              ].map(([Icon, title, detail, step, color]) => (
                <div key={step} className={`rounded-2xl p-5 ${color}`}>
                  <span className="flex items-center justify-between"><Icon className="h-6 w-6" /><span className="font-heading text-3xl">{step}</span></span>
                  <h3 className="mt-6 text-sm font-bold text-black">{title}</h3>
                  <p className="mt-2 text-xs leading-5 text-black/75">{detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl gap-8 px-4 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-[.7fr_1.3fr] lg:px-8">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[.18em] text-[#C65F67]">Good to know</p>
            <h2 className="mt-2 font-heading text-3xl leading-tight text-black sm:text-5xl">A little more peace of mind.</h2>
            <p className="mt-3 text-sm leading-6 text-[#514949]">We bring local customers and skilled professionals closer, so finding a helping hand feels less like work.</p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black"><ShieldCheck className="h-4 w-4 text-[#F47D84]" /> Profiles reviewed</div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              [BadgeCheck, "Profiles reviewed", "Approval process for service providers", "bg-[#FFF0B0]"],
              [MapPin, "Rooted in your area", "Local professionals, not far-away listings", "bg-[#91E3ED]"],
              [CalendarCheck, "Clear next steps", "Simple ways to request the work you need", "bg-[#FF969B]"],
              [Users, "People-first support", "A team you can reach when you need help", "bg-[#A8C5F5]"],
            ].map(([Icon, title, detail, color]) => (
              <div key={title} className={`flex gap-3 rounded-2xl p-4 ${color}`}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/70 text-black"><Icon className="h-5 w-5" /></span>
                <span><span className="block text-sm font-bold text-black">{title}</span><span className="mt-1 block text-xs leading-5 text-black/70">{detail}</span></span>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 sm:pt-20 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-[.65fr_1.35fr]">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[.18em] text-[#C65F67]">Questions?</p>
              <h2 className="mt-2 font-heading text-3xl text-black sm:text-5xl">We’ve got answers.</h2>
              <p className="mt-3 text-sm leading-6 text-[#514949]">Our support team is happy to help whenever you need us.</p>
              <button type="button" onClick={() => navigate("/contact")} className="mt-5 inline-flex items-center gap-2 rounded-full bg-black px-5 py-3 text-xs font-semibold text-white">Visit support <ArrowRight className="h-4 w-4" /></button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {faqs.map(([question, answer]) => (
                <details key={question} className="group rounded-2xl border border-black/10 bg-white p-5 open:bg-[#FFF7F5]">
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-3 text-sm font-bold text-black">
                    {question}<ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-[#F47D84] transition group-open:rotate-90" />
                  </summary>
                  <p className="mt-3 text-xs leading-6 text-[#514949]">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 sm:pt-20 lg:px-8">
          <LeadForm service="General Home Enquiry" title="Not sure where to start?" subtitle="Tell us what you need. Our local team will help you find the right service." className="!mt-0" />
        </div>
      </main>
    </>
  );
}
