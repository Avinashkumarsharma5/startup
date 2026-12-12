import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Bell, Menu, X } from "lucide-react";

export function StatCard({ label, value, tone = "amber" }) {
  const tones = {
    amber: "border-orange-100 bg-orange-50 text-orange-900",
    blue: "border-blue-100 bg-blue-50 text-blue-900",
    green: "border-emerald-100 bg-emerald-50 text-emerald-900",
    red: "border-red-100 bg-red-50 text-red-900",
  };
  return (
    <article className={`rounded-2xl border p-4 ${tones[tone] || tones.amber}`}>
      <p className="text-xs font-semibold opacity-75">{label}</p>
      <p className="mt-2 text-2xl font-black">{value}</p>
    </article>
  );
}

export function EmptyState({ title, description }) {
  return (
    <div className="rounded-2xl border border-dashed border-orange-200 bg-white p-8 text-center">
      <p className="font-bold text-slate-800">{title}</p>
      {description && <p className="mt-2 text-sm text-slate-500">{description}</p>}
    </div>
  );
}

export default function DashboardLayout({ title, role, links = [], children }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  return (
    <div className="min-h-screen bg-[#FFF9F2]">
      <button type="button" onClick={() => setOpen((value) => !value)} className="fixed left-4 top-20 z-[70] rounded-xl bg-[#7A1A1A] p-2 text-white lg:hidden" aria-label="Toggle dashboard menu">
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>
      <aside className={`fixed bottom-0 left-0 top-16 z-[65] w-64 border-r border-orange-100 bg-white p-4 shadow-sm transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="rounded-2xl bg-[#7A1A1A] p-4 text-white">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-200">{role}</p>
          <p className="mt-1 font-bold">Dashboard</p>
        </div>
        <nav className="mt-4 space-y-1">
          {links.map((link) => (
            <Link key={link.path} to={link.path} onClick={() => setOpen(false)} className={`block rounded-xl px-3 py-2.5 text-sm font-semibold ${location.pathname === link.path ? "bg-orange-50 text-[#7A1A1A]" : "text-slate-600 hover:bg-slate-50"}`}>
              {link.label}
            </Link>
          ))}
        </nav>
        <Link to="/notifications" className="mt-4 flex items-center gap-2 rounded-xl border border-orange-100 px-3 py-2.5 text-sm font-bold text-slate-700"><Bell className="h-4 w-4 text-orange-600" /> Notifications</Link>
      </aside>
      <main className="pt-16 lg:ml-64">
        <header className="border-b border-orange-100 bg-white px-5 py-5 pl-16 lg:px-8 lg:pl-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-700">{role}</p>
          <h1 className="mt-1 text-2xl font-black text-slate-900">{title}</h1>
        </header>
        <div className="p-5 lg:p-8">{children}</div>
      </main>
    </div>
  );
}
