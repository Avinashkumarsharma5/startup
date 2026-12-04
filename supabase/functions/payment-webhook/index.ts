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

function equalHexValues(left: string, right: string) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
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
    if (!equalHexValues(expected, signature)) throw new Error("Invalid webhook signature.");

    const event = JSON.parse(rawBody);
    if (event.event !== "payment.captured") {
      return new Response(JSON.stringify({ received: true }), { status: 200, headers: { "Content-Type": "application/json" } });
    }

    const payment = event.payload?.payment?.entity;
    const orderId = String(payment?.order_id || "");
    const paymentId = String(payment?.id || "");
    const eventId = String(event.id || request.headers.get("x-razorpay-event-id") || "");
    if (!orderId || !paymentId || !eventId) throw new Error("Incomplete Razorpay payment event.");
    if (payment.status !== "captured") throw new Error("Razorpay event is not a captured payment.");

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: existingEvent, error: existingEventError } = await adminClient
      .from("payment_events")
      .select("id")
      .eq("provider", "RAZORPAY")
      .eq("gateway_event_id", eventId)
      .maybeSingle();
    if (existingEventError) throw existingEventError;
    if (existingEvent) {
      return new Response(JSON.stringify({ received: true, duplicate: true }), { status: 200, headers: { "Content-Type": "application/json" } });
    }

    const { data: paymentOrder, error: paymentOrderError } = await adminClient
      .from("payment_orders")
      .select("booking_id,quotation_id,customer_id,amount,currency")
      .eq("gateway_order_id", orderId)
      .maybeSingle();
    if (paymentOrderError) throw paymentOrderError;
    if (!paymentOrder) throw new Error("Unknown payment order.");
    if (payment.currency !== paymentOrder.currency || Number(payment.amount) !== Math.round(Number(paymentOrder.amount) * 100)) {
      throw new Error("Webhook amount mismatch.");
    }

    const { error: rpcError } = await adminClient.rpc("record_verified_booking_payment", {
      p_booking_id: paymentOrder.booking_id,
      p_gateway_payment_id: paymentId,
      p_gateway_order_id: orderId,
      p_gateway_signature: null,
      p_amount: Number(paymentOrder.amount),
      p_currency: paymentOrder.currency,
    });
    if (rpcError) throw rpcError;

    const { error: eventInsertError } = await adminClient.from("payment_events").insert({
      booking_id: paymentOrder.booking_id,
      provider: "RAZORPAY",
      event_type: "WEBHOOK_PAYMENT_CAPTURED",
      gateway_order_id: orderId,
      gateway_payment_id: paymentId,
      gateway_event_id: eventId,
      amount: Number(paymentOrder.amount),
      payload: { event_type: event.event, gateway_status: payment.status },
    });
    if (eventInsertError?.code === "23505") {
      return new Response(JSON.stringify({ received: true, duplicate: true }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (eventInsertError) throw eventInsertError;

    return new Response(JSON.stringify({ received: true }), { status: 200, headers: { "Content-Type": "application/json" } });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Webhook processing failed." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
});
