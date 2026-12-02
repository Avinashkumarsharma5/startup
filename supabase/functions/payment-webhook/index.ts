import { createClient } from "npm:@supabase/supabase-js@2";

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

Deno.serve(async (request) => {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const webhookSecret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET");
    if (!supabaseUrl || !serviceRoleKey || !webhookSecret) {
      throw new Error("Payment webhook configuration is missing.");
    }
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature") || "";
    const expected = await hmacSha256Hex(webhookSecret, rawBody);
    if (expected !== signature) throw new Error("Invalid webhook signature.");

    const event = JSON.parse(rawBody);
    if (event.event !== "payment.captured") {
      return new Response(JSON.stringify({ received: true }), { status: 200, headers: { "Content-Type": "application/json" } });
    }

    const payment = event.payload?.payment?.entity;
    const orderId = String(payment?.order_id || "");
    const paymentId = String(payment?.id || "");
    if (!orderId || !paymentId) throw new Error("Incomplete Razorpay payment event.");

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: existingPayment } = await adminClient
      .from("payments")
      .select("id")
      .eq("gateway_payment_id", paymentId)
      .maybeSingle();
    if (existingPayment) {
      return new Response(JSON.stringify({ received: true, duplicate: true }), { status: 200, headers: { "Content-Type": "application/json" } });
    }

    const { data: eventRow } = await adminClient
      .from("payment_events")
      .select("booking_id,amount")
      .eq("gateway_order_id", orderId)
      .eq("event_type", "ORDER_CREATED")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!eventRow?.booking_id) throw new Error("Unknown or mismatched payment order.");

    const { data: booking, error: bookingError } = await adminClient
      .from("bookings")
      .select("id,customer_id,total_amount,payment_status")
      .eq("id", eventRow.booking_id)
      .maybeSingle();
    if (bookingError) throw bookingError;
    if (!booking) throw new Error("Booking not found.");
    if (Number(payment.amount) !== Math.round(Number(booking.total_amount) * 100)) {
      throw new Error("Webhook amount mismatch.");
    }

    const { error: rpcError } = await adminClient.rpc("record_verified_booking_payment", {
      p_booking_id: booking.id,
      p_gateway_payment_id: paymentId,
      p_gateway_order_id: orderId,
      p_gateway_signature: signature,
      p_amount: Number(booking.total_amount),
      p_currency: "INR",
    });
    if (rpcError) throw rpcError;

    await adminClient.from("payment_events").insert({
      booking_id: booking.id,
      provider: "RAZORPAY",
      event_type: "WEBHOOK_PAYMENT_CAPTURED",
      gateway_order_id: orderId,
      gateway_payment_id: paymentId,
      amount: Number(booking.total_amount),
      payload: event.payload,
    });

    return new Response(JSON.stringify({ received: true }), { status: 200, headers: { "Content-Type": "application/json" } });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Webhook processing failed." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
});
