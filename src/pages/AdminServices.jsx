import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { requireSupabase } from "../lib/supabase";
import { validateCategoryInput, validateServiceInput } from "../modules/services/services.validation";

export default function AdminServices() {
  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [categoryForm, setCategoryForm] = useState({ name: "", slug: "", description: "", icon: "", sortOrder: 0 });
  const [serviceForm, setServiceForm] = useState({ name: "", slug: "", categoryId: "", description: "", pricingType: "FIXED", basePrice: "0" });
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const client = requireSupabase();
      const [categoryResult, serviceResult] = await Promise.all([
        client.from("service_categories").select("*").order("sort_order").order("name"),
        client.from("services").select("id,name,slug,category_id,description,base_price,pricing_type,is_active,booking_available").order("name"),
      ]);
      if (categoryResult.error) throw categoryResult.error;
      if (serviceResult.error) throw serviceResult.error;
      setCategories(categoryResult.data || []);
      setServices(serviceResult.data || []);
    } catch (error) {
      toast.error(error.message || "Marketplace services could not be loaded.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const createCategory = async (event) => {
    event.preventDefault();
    const errorMessage = validateCategoryInput(categoryForm);
    if (errorMessage) return toast.error(errorMessage);
    try {
      const { error } = await requireSupabase().from("service_categories").insert({
        name: categoryForm.name.trim(),
        slug: categoryForm.slug.trim().toLowerCase(),
        description: categoryForm.description.trim() || null,
        icon: categoryForm.icon.trim() || null,
        sort_order: Number(categoryForm.sortOrder) || 0,
        is_active: true,
      });
      if (error) throw error;
      setCategoryForm({ name: "", slug: "", description: "", icon: "", sortOrder: 0 });
      toast.success("Service category created.");
      await load();
    } catch (error) {
      toast.error(error.message || "Category could not be created.");
    }
  };

  const createService = async (event) => {
    event.preventDefault();
    const errorMessage = validateServiceInput({ name: serviceForm.name, slug: serviceForm.slug, categoryId: serviceForm.categoryId, basePrice: serviceForm.basePrice });
    if (errorMessage) return toast.error(errorMessage);
    try {
      const { error } = await requireSupabase().from("services").insert({
        name: serviceForm.name.trim(),
        slug: serviceForm.slug.trim().toLowerCase(),
        category: categories.find((item) => item.id === serviceForm.categoryId)?.name || "Other",
        category_id: serviceForm.categoryId,
        description: serviceForm.description.trim() || null,
        base_price: Number(serviceForm.basePrice),
        pricing_type: serviceForm.pricingType,
        is_active: true,
        booking_available: true,
      });
      if (error) throw error;
      setServiceForm({ name: "", slug: "", categoryId: "", description: "", pricingType: "FIXED", basePrice: "0" });
      toast.success("Service created.");
      await load();
    } catch (error) {
      toast.error(error.message || "Service could not be created.");
    }
  };

  const toggleCategory = async (category) => {
    try {
      const { error } = await requireSupabase().from("service_categories").update({ is_active: !category.is_active }).eq("id", category.id);
      if (error) throw error;
      await load();
    } catch (error) {
      toast.error(error.message || "Category status could not be changed.");
    }
  };

  return (
    <main className="min-h-screen bg-[#FFF9F2] px-4 pb-24 pt-24 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-700">Administration</p>
        <h1 className="mt-2 text-3xl font-bold text-[#7A1A1A]">Service Management</h1>
        {loading ? <p className="mt-6 rounded-2xl bg-white p-5">Loading...</p> : (
          <div className="mt-6 grid gap-5 lg:grid-cols-2">
            <form onSubmit={createCategory} className="rounded-2xl border border-orange-100 bg-white p-5">
              <h2 className="font-bold text-slate-900">Create category</h2>
              <div className="mt-4 grid gap-3">
                <input required value={categoryForm.name} onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value, slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") })} placeholder="Category name" className="rounded-xl border border-slate-200 px-3 py-2.5" />
                <input required value={categoryForm.slug} onChange={(e) => setCategoryForm({ ...categoryForm, slug: e.target.value })} placeholder="Slug" className="rounded-xl border border-slate-200 px-3 py-2.5" />
                <input value={categoryForm.description} onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })} placeholder="Description" className="rounded-xl border border-slate-200 px-3 py-2.5" />
                <div className="grid grid-cols-2 gap-3">
                  <input value={categoryForm.icon} onChange={(e) => setCategoryForm({ ...categoryForm, icon: e.target.value })} placeholder="Icon key" className="rounded-xl border border-slate-200 px-3 py-2.5" />
                  <input type="number" value={categoryForm.sortOrder} onChange={(e) => setCategoryForm({ ...categoryForm, sortOrder: e.target.value })} placeholder="Display order" className="rounded-xl border border-slate-200 px-3 py-2.5" />
                </div>
                <button type="submit" className="rounded-xl bg-[#7A1A1A] px-4 py-3 font-bold text-white">Create category</button>
              </div>
            </form>
            <form onSubmit={createService} className="rounded-2xl border border-orange-100 bg-white p-5">
              <h2 className="font-bold text-slate-900">Create service</h2>
              <div className="mt-4 grid gap-3">
                <select required value={serviceForm.categoryId} onChange={(e) => setServiceForm({ ...serviceForm, categoryId: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5"><option value="">Parent category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>
                <input required value={serviceForm.name} onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value, slug: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") })} placeholder="Service name" className="rounded-xl border border-slate-200 px-3 py-2.5" />
                <input required value={serviceForm.slug} onChange={(e) => setServiceForm({ ...serviceForm, slug: e.target.value })} placeholder="Slug" className="rounded-xl border border-slate-200 px-3 py-2.5" />
                <input value={serviceForm.description} onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })} placeholder="Description" className="rounded-xl border border-slate-200 px-3 py-2.5" />
                <div className="grid grid-cols-2 gap-3">
                  <select value={serviceForm.pricingType} onChange={(e) => setServiceForm({ ...serviceForm, pricingType: e.target.value })} className="rounded-xl border border-slate-200 px-3 py-2.5">{["FIXED","HOURLY","DAILY","PER_SQUARE_FOOT","PER_PROJECT","INSPECTION_REQUIRED","QUOTATION_REQUIRED"].map((value) => <option key={value}>{value}</option>)}</select>
                  <input type="number" min="0" value={serviceForm.basePrice} onChange={(e) => setServiceForm({ ...serviceForm, basePrice: e.target.value })} placeholder="Base price" className="rounded-xl border border-slate-200 px-3 py-2.5" />
                </div>
                <button type="submit" className="rounded-xl bg-[#7A1A1A] px-4 py-3 font-bold text-white">Create service</button>
              </div>
            </form>
          </div>
        )}
        <section className="mt-6 grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-orange-100 bg-white p-5"><h2 className="font-bold">Categories</h2><div className="mt-3 space-y-2">{categories.map((category) => <button key={category.id} type="button" onClick={() => toggleCategory(category)} className="flex w-full items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-left text-sm"><span>{category.name}</span><span className={category.is_active ? "text-emerald-700" : "text-slate-400"}>{category.is_active ? "Active" : "Inactive"}</span></button>)}</div></div>
          <div className="rounded-2xl border border-orange-100 bg-white p-5"><h2 className="font-bold">Services</h2><div className="mt-3 space-y-2">{services.map((service) => <div key={service.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-sm"><span>{service.name}</span><span className="text-xs text-slate-500">{service.pricing_type}</span></div>)}</div></div>
        </section>
      </div>
    </main>
  );
}
