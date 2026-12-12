import { requireSupabase } from "../../lib/supabase";

export async function fetchActiveServiceCategories() {
  const { data, error } = await requireSupabase()
    .from("service_categories")
    .select("id,name,slug,description,icon,image_url,sort_order,seo_title,seo_description")
    .eq("is_active", true)
    .order("sort_order")
    .order("name");
  if (error) throw error;
  return data || [];
}

export async function fetchActiveServices({ categoryId = null, page = 1, pageSize = 25 } = {}) {
  let query = requireSupabase()
    .from("services")
    .select("id,name,slug,category_id,description,image_url,base_price,pricing_type,unit,estimated_duration_minutes,booking_available,seo_title,seo_description", { count: "exact" })
    .eq("is_active", true)
    .eq("booking_available", true)
    .order("name")
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (categoryId) query = query.eq("category_id", categoryId);
  const { data, error, count } = await query;
  if (error) throw error;
  return { rows: data || [], count: count || 0, page, pageSize };
}
