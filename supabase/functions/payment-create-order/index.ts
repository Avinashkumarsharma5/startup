import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const razorpayKeyId = Deno.env.get("RAZORPAY_KEY_ID");
    const razorpayKeySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!supabaseUrl || !anonKey || !serviceRoleKey || !razorpayKeyId || !razorpayKeySecret) {
      throw new Error("Payment gateway configuration is missing.");
    }

    const authorization = request.headers.get("Authorization");
    if (!authorization) throw new Error("Authentication required.");
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser();
    if (authError || !authData.user) throw new Error("Authentication required.");

    const body = await request.json();
    const bookingId = String(body.booking_id || "");
    const quoteId = String(body.quotation_id || "");
    if (!bookingId || !quoteId) throw new Error("Booking and quotation are required.");

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: quote, error: quoteError } = await adminClient
      .from("booking_quotations")
      .select("id,booking_id,amount,status")
      .eq("id", quoteId)
      .eq("booking_id", bookingId)
      .maybeSingle();
    if (quoteError) throw quoteError;
    if (!quote || quote.status !== "APPROVED") throw new Error("A valid approved quotation is required.");

    const { data: booking, error: bookingError } = await adminClient
      .from("bookings")
      .select("id,customer_id,total_amount,payment_status")
      .eq("id", bookingId)
      .maybeSingle();
    if (bookingError) throw bookingError;
    if (!booking) throw new Error("Booking not found.");
    if (booking.customer_id !== authData.user.id) throw new Error("Payment access denied.");
    if (booking.payment_status === "PAID") throw new Error("This booking is already paid.");
    if (Number(booking.total_amount) !== Number(quote.amount)) throw new Error("Quotation amount mismatch.");

    const amountPaise = Math.round(Number(quote.amount) * 100);
    if (!Number.isSafeInteger(amountPaise) || amountPaise < 100) throw new Error("Invalid payment amount.");

    const basic = btoa(`${razorpayKeyId}:${razorpayKeySecret}`);
    const gatewayResponse = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { "Authorization": `Basic ${basic}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt: `booking_${bookingId.slice(0, 18)}`,
        notes: { booking_id: bookingId, quotation_id: quoteId, customer_id: authData.user.id },
      }),
    });
    const gatewayOrder = await gatewayResponse.json();
    if (!gatewayResponse.ok) throw new Error(gatewayOrder.error?.description || "Payment order could not be created.");

    await adminClient.from("payment_events").insert({
      booking_id: bookingId,
      provider: "RAZORPAY",
      event_type: "ORDER_CREATED",
      gateway_order_id: gatewayOrder.id,
      amount: Number(quote.amount),
      payload: { customer_id: authData.user.id },
    });

    return new Response(JSON.stringify({
      key_id: razorpayKeyId,
      order_id: gatewayOrder.id,
      amount: amountPaise,
      currency: "INR",
      booking_id: bookingId,
      quotation_id: quoteId,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Payment order failed." }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
