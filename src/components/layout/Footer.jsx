import React from "react";
import {
  Facebook, Instagram, Youtube, MapPin, Mail, Phone, ArrowUpRight,
} from "lucide-react";
import { Link } from "react-router-dom";
import { SUPPORT_EMAIL, SUPPORT_PHONE_DISPLAY } from "../../lib/support";
import { BRAND } from "../../config/brand";

const serviceLinks = [
  ["All services", "/services"],
  ["Construction", "/construction"],
  ["Pandit Ji", "/pandit-booking"],
];

const companyLinks = [
  ["About us", "/about"],
  ["Become a professional", "/vendor-registration"],
  ["Help & support", "/contact"],
];
const socialLinks = [
  [Facebook, BRAND.socialLinks.facebook, "Facebook"],
  [Instagram, BRAND.socialLinks.instagram, "Instagram"],
  [Youtube, BRAND.socialLinks.youtube, "YouTube"],
].filter(([, href]) => Boolean(href));

export default function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-[#F2DDDE] bg-[#FFF7F5] px-5 pb-24 pt-12 text-[#171717] sm:px-8 sm:pb-10 sm:pt-14">
      <div className="absolute -right-32 -top-40 h-96 w-96 rounded-full border-[55px] border-[#F47D84]/10" />
      <div className="absolute -bottom-36 left-[30%] h-72 w-72 rounded-full bg-[#F47D84]/10 blur-3xl" />
      <div className="relative mx-auto max-w-7xl">
        <div className="grid gap-10 border-b border-white/10 pb-10 md:grid-cols-[1.4fr_.8fr_.8fr_1.1fr] md:gap-8">
          <div>
            <Link to="/" className="inline-flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white p-1.5">
                <img src={BRAND.logo} alt={BRAND.parentBrand} className="h-full w-full object-contain" />
              </span>
              <span>
                <span className="block font-heading text-lg font-bold">{BRAND.name}</span>
                <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[.15em] text-[#C65F67]">Powered by {BRAND.parentBrand}</span>
              </span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-6 text-[#665B5B]">
              Good work starts close to home. Find trusted local professionals for the jobs and moments that matter.
            </p>
            {socialLinks.length > 0 && (
              <div className="mt-5 flex gap-2">
                {socialLinks.map(([Icon, href, label]) => (
                  <a key={label} href={href} aria-label={label} className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E8D3D3] text-[#514949] transition hover:border-[#F47D84] hover:bg-white hover:text-[#C65F67]">
                    <Icon className="h-4 w-4" />
                  </a>
                ))}
              </div>
            )}
          </div>

          <div>
            <h2 className="text-sm font-bold text-black">Explore</h2>
            <ul className="mt-4 space-y-3">
              {serviceLinks.map(([label, path]) => <li key={path}><Link to={path} className="text-sm text-[#665B5B] transition hover:text-black">{label}</Link></li>)}
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-bold text-black">Sanskaraa</h2>
            <ul className="mt-4 space-y-3">
              {companyLinks.map(([label, path]) => <li key={path}><Link to={path} className="text-sm text-[#665B5B] transition hover:text-black">{label}</Link></li>)}
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-bold text-black">Let’s talk</h2>
            <div className="mt-4 space-y-3 text-sm text-[#665B5B]">
              <p className="flex items-start gap-2.5"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#F47D84]" /> Ranchi, Jharkhand, India</p>
              <a href="tel:6201486202" className="flex items-center gap-2.5 transition hover:text-black"><Phone className="h-4 w-4 text-[#F47D84]" /> {SUPPORT_PHONE_DISPLAY}</a>
              <a href={`mailto:${SUPPORT_EMAIL}`} className="flex items-center gap-2.5 transition hover:text-black"><Mail className="h-4 w-4 text-[#F47D84]" /> {SUPPORT_EMAIL}</a>
            </div>
            <Link to="/contact" className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-[#C65F67] hover:text-black">Get in touch <ArrowUpRight className="h-3.5 w-3.5" /></Link>
          </div>
        </div>

        <div className="flex flex-col gap-3 pt-5 text-xs text-[#8A7B7B] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {BRAND.name}. Made for Jharkhand.</p>
          <div className="flex gap-5">
            <Link to="/privacy" className="transition hover:text-black">Privacy</Link>
            <Link to="/terms" className="transition hover:text-black">Terms</Link>
            <Link to="/refund-policy" className="transition hover:text-black">Refund policy</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
