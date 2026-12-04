import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function hmacSha256Hex(secret: string, payload: string) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return Array.from(new Uint8Array(signature)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function equalHexValues(left: string, right: string) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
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
    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } } });
    const { data: authData, error: authError } = await userClient.auth.getUser();
    if (authError || !authData.user) throw new Error("Authentication required.");

    const body = await request.json();
    const bookingId = String(body.booking_id || "");
    const quoteId = String(body.quotation_id || "");
    const gatewayOrderId = String(body.razorpay_order_id || "");
    const gatewayPaymentId = String(body.razorpay_payment_id || "");
    const gatewaySignature = String(body.razorpay_signature || "");
    if (!bookingId || !quoteId || !gatewayOrderId || !gatewayPaymentId || !gatewaySignature) {
      throw new Error("Incomplete payment verification data.");
    }

    const expected = await hmacSha256Hex(razorpayKeySecret, `${gatewayOrderId}|${gatewayPaymentId}`);
    if (!equalHexValues(expected, gatewaySignature)) throw new Error("Payment signature verification failed.");

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: quote, error: quoteError } = await adminClient
      .from("booking_quotations")
      .select("id,booking_id,provider_id,amount,status")
      .eq("id", quoteId)
      .eq("booking_id", bookingId)
      .maybeSingle();
    if (quoteError) throw quoteError;
    if (!quote || quote.status !== "APPROVED") throw new Error("Approved quotation not found.");

    const { data: booking, error: bookingError } = await adminClient
      .from("bookings")
      .select("id,customer_id,provider_id,total_amount,payment_status")
      .eq("id", bookingId)
      .maybeSingle();
    if (bookingError) throw bookingError;
    if (!booking || booking.customer_id !== authData.user.id) throw new Error("Payment access denied.");
    if (!booking.provider_id || quote.provider_id !== booking.provider_id) {
      throw new Error("The approved quotation does not belong to the assigned provider.");
    }
    if (Number(booking.total_amount) !== Number(quote.amount)) throw new Error("Quotation amount mismatch.");

    const { data: paymentOrder, error: paymentOrderError } = await adminClient
      .from("payment_orders")
      .select("booking_id,quotation_id,customer_id,amount,currency,status")
      .eq("gateway_order_id", gatewayOrderId)
      .maybeSingle();
    if (paymentOrderError) throw paymentOrderError;
    if (
      !paymentOrder
      || paymentOrder.booking_id !== bookingId
      || paymentOrder.quotation_id !== quoteId
      || paymentOrder.customer_id !== authData.user.id
      || Number(paymentOrder.amount) !== Number(quote.amount)
      || paymentOrder.currency !== "INR"
      || !["CREATED", "PAID"].includes(paymentOrder.status)
    ) {
      throw new Error("Payment order does not match this booking and approved quotation.");
    }

    const gatewayResponse = await fetch(`https://api.razorpay.com/v1/payments/${gatewayPaymentId}`, {
      headers: { "Authorization": `Basic ${btoa(`${razorpayKeyId}:${razorpayKeySecret}`)}` },
    });
    const gatewayPayment = await gatewayResponse.json();
    if (!gatewayResponse.ok) throw new Error("Gateway payment could not be verified.");
    if (gatewayPayment.status !== "captured") {
      throw new Error("Payment is not in a completed state.");
    }
    if (gatewayPayment.order_id !== gatewayOrderId) throw new Error("Gateway order mismatch.");
    if (Number(gatewayPayment.amount) !== Math.round(Number(quote.amount) * 100)) throw new Error("Gateway amount mismatch.");

    const { error: rpcError } = await adminClient.rpc("record_verified_booking_payment", {
      p_booking_id: bookingId,
      p_gateway_payment_id: gatewayPaymentId,
      p_gateway_order_id: gatewayOrderId,
      p_gateway_signature: gatewaySignature,
      p_amount: Number(quote.amount),
      p_currency: "INR",
    });
    if (rpcError) throw rpcError;

    const { error: eventInsertError } = await adminClient.from("payment_events").insert({
      booking_id: bookingId,
      provider: "RAZORPAY",
      event_type: "PAYMENT_VERIFIED",
      gateway_order_id: gatewayOrderId,
      gateway_payment_id: gatewayPaymentId,
      amount: Number(quote.amount),
      payload: { customer_id: authData.user.id, gateway_status: gatewayPayment.status },
    });
    if (eventInsertError) console.error("Payment was recorded, but its audit event could not be saved:", eventInsertError);

    return new Response(JSON.stringify({ verified: true, booking_id: bookingId }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(JSON.stringify({ verified: false, error: error instanceof Error ? error.message : "Payment verification failed." }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
