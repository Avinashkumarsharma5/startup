import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";
import DashboardLayout, { EmptyState } from "../../components/dashboard/DashboardLayout";
import { requireSupabase } from "../../lib/supabase";

export default function ContentDashboard() {
  const [pages, setPages] = useState([]);
  const [form, setForm] = useState({ slug: "", title: "", content: "" });
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const { data, error } = await requireSupabase().from("content_pages").select("id,slug,title,status,seo_title,updated_at").order("updated_at", { ascending: false });
    if (error) throw error;
    setPages(data || []);
  };

  useEffect(() => {
    let active = true;
    load().catch((error) => toast.error(error.message || "Content pages could not be loaded."))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const createPage = async (event) => {
    event.preventDefault();
    try {
      const slug = form.slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      if (!slug || !form.title.trim()) throw new Error("Slug and title are required.");
      const { error } = await requireSupabase().from("content_pages").insert({ slug, title: form.title.trim(), content: form.content, status: "DRAFT" });
      if (error) throw error;
      setForm({ slug: "", title: "", content: "" });
      await load();
      toast.success("Content page saved as draft.");
    } catch (error) {
      toast.error(error.message || "Content page could not be created.");
    }
  };

  return (
    <DashboardLayout title="Content management" role="Content Manager" links={[
      { label: "Pages", path: "/dashboard/content" },
    ]}>
      <form onSubmit={createPage} className="rounded-2xl border border-orange-100 bg-white p-5">
        <h2 className="font-black">Create draft page</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <input required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Page title" className="rounded-xl border border-slate-200 px-3 py-2.5" />
          <input required value={form.slug} onChange={(event) => setForm({ ...form, slug: event.target.value })} placeholder="URL slug" className="rounded-xl border border-slate-200 px-3 py-2.5" />
          <textarea value={form.content} onChange={(event) => setForm({ ...form, content: event.target.value })} rows="5" placeholder="Page content" className="rounded-xl border border-slate-200 px-3 py-2.5 sm:col-span-2" />
        </div>
        <button type="submit" className="mt-4 rounded-xl bg-[#171717] px-4 py-2.5 text-sm font-bold text-white">Save draft</button>
      </form>
      <section className="mt-6 rounded-2xl border border-orange-100 bg-white p-5">
        <h2 className="font-black">Pages</h2>
        {loading ? <p className="mt-3 text-sm text-slate-500">Loading pages...</p> : pages.length ? <div className="mt-3 space-y-2">{pages.map((page) => <article key={page.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3"><div><p className="font-bold">{page.title}</p><p className="text-xs text-slate-500">/{page.slug}</p></div><span className="rounded-full bg-slate-100 px-2 py-1 text-xs">{page.status}</span></article>)}</div> : <div className="mt-3"><EmptyState title="No content pages" description="Create the first draft above." /></div>}
      </section>
    </DashboardLayout>
  );
}
