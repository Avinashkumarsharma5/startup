import { requireSupabase } from "../../lib/supabase";

export async function reviseBookingQuotation({
  quoteId,
  labourAmount,
  materialAmount,
  inspectionAmount,
  additionalAmount,
  taxAmount,
  terms,
  notes,
}) {
  const { data, error } = await requireSupabase().rpc("revise_booking_quotation", {
    p_quote_id: quoteId,
    p_labour_amount: Number(labourAmount || 0),
    p_material_amount: Number(materialAmount || 0),
    p_inspection_amount: Number(inspectionAmount || 0),
    p_additional_amount: Number(additionalAmount || 0),
    p_tax_amount: Number(taxAmount || 0),
    p_terms: terms || null,
    p_notes: notes || null,
  });
  if (error) throw error;
  return data;
}
