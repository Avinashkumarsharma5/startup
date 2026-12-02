import { requireSupabase } from "./supabase";

function loadRazorpayScript() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) {
      resolve();
      return;
    }
    const existing = document.querySelector('script[data-razorpay-checkout]');
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Razorpay checkout could not be loaded.")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.dataset.razorpayCheckout = "true";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Razorpay checkout could not be loaded."));
    document.head.appendChild(script);
  });
}

export async function startBookingPayment({ bookingId, quotationId }) {
  await loadRazorpayScript();
  const client = requireSupabase();
  const { data, error } = await client.functions.invoke("payment-create-order", {
    body: { booking_id: bookingId, quotation_id: quotationId },
  });
  if (error) throw error;
  if (!data?.order_id || !data?.key_id) throw new Error("Payment order was not returned by the server.");

  return new Promise((resolve, reject) => {
    const checkout = new window.Razorpay({
      key: data.key_id,
      order_id: data.order_id,
      amount: data.amount,
      currency: data.currency,
      name: "NEW MARKETPLACE NAME",
      description: "Local services booking",
      prefill: {},
      theme: { color: "#800000" },
      handler: async (payment) => {
        try {
          const { data: verification, error: verificationError } = await client.functions.invoke("payment-verify", {
            body: {
              booking_id: bookingId,
              quotation_id: quotationId,
              razorpay_order_id: payment.razorpay_order_id,
              razorpay_payment_id: payment.razorpay_payment_id,
              razorpay_signature: payment.razorpay_signature,
            },
          });
          if (verificationError) throw verificationError;
          if (!verification?.verified) throw new Error("Payment verification failed.");
          resolve(verification);
        } catch (verificationFailure) {
          reject(verificationFailure);
        }
      },
      modal: {
        ondismiss: () => reject(new Error("Payment was cancelled.")),
      },
    });
    checkout.on("payment.failed", (response) => {
      reject(new Error(response?.error?.description || "Payment failed."));
    });
    checkout.open();
  });
}
