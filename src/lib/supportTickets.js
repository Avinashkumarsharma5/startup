import { requireSupabase } from "./supabase";

export async function createSupportTicket({ subject, category, message }) {
  const { data, error } = await requireSupabase().rpc("create_support_ticket", {
    p_subject: subject,
    p_category: category,
    p_message: message,
  });
  if (error) throw error;
  return data;
}

export async function fetchSupportTickets({ operations = false } = {}) {
  const client = requireSupabase();
  let query = client
    .from("support_tickets")
    .select("id,ticket_ref,customer_id,subject,category,priority,status,created_at,updated_at")
    .order("updated_at", { ascending: false })
    .limit(operations ? 200 : 50);
  if (!operations) {
    const { data: { user }, error: authError } = await client.auth.getUser();
    if (authError) throw authError;
    if (!user) throw new Error("Sign in to view your support tickets.");
    query = query.eq("customer_id", user.id);
  }
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function fetchSupportMessages(ticketId) {
  const { data, error } = await requireSupabase()
    .from("support_ticket_messages")
    .select("id,ticket_id,sender_id,message,created_at")
    .eq("ticket_id", ticketId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function replyToSupportTicket(ticketId, message) {
  const { data, error } = await requireSupabase().rpc("reply_support_ticket", {
    p_ticket_id: ticketId,
    p_message: message,
  });
  if (error) throw error;
  return data;
}

export async function updateSupportTicketStatus(ticketId, status) {
  const { data, error } = await requireSupabase().rpc("update_support_ticket_status", {
    p_ticket_id: ticketId,
    p_status: status,
  });
  if (error) throw error;
  return data;
}
