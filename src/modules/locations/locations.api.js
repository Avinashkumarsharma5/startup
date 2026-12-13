import { requireSupabase } from "../../lib/supabase";

export async function fetchActiveStates() {
  const { data, error } = await requireSupabase()
    .from("locations")
    .select("id,name")
    .eq("is_active", true)
    .eq("level", "STATE")
    .is("parent_id", null)
    .order("name");
  if (error) throw error;
  return data || [];
}

export async function fetchLocationsByParent(parentId, level = null) {
  let query = requireSupabase()
    .from("locations")
    .select("id,name")
    .eq("is_active", true)
    .eq("parent_id", parentId)
    .order("name");
  if (level) query = query.eq("level", level);
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function fetchLocationByCode(code) {
  const { data, error } = await requireSupabase()
    .from("locations")
    .select("id,name,code,level,parent_id")
    .eq("code", code)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw error;
  return data;
}
