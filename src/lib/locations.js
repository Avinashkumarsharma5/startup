import { requireSupabase } from "./supabase";

export async function fetchJharkhandDistricts() {
  const client = requireSupabase();
  const { data: state, error: stateError } = await client
    .from("locations")
    .select("id")
    .eq("code", "IN-JH")
    .eq("level", "STATE")
    .eq("is_active", true)
    .single();
  if (stateError) throw stateError;

  const { data, error } = await client
    .from("locations")
    .select("id,name,sort_order")
    .eq("parent_id", state.id)
    .eq("level", "DISTRICT")
    .eq("is_active", true)
    .order("sort_order")
    .order("name");
  if (error) throw error;
  return data || [];
}
