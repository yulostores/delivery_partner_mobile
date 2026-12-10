// The rider's ₹1,000 food safety fee (yulo_backend services/riderFee.service.js). Until it is paid
// the rider can't go online. Paying opens the backend's Razorpay checkout page in the phone's
// browser; the page confirms the payment, and GET /partner/security-fee (re-read when the app
// comes back to the foreground) picks it up — it also asks Razorpay itself if the page was closed
// before it could confirm.

import { Linking } from "react-native";
import { useQuery } from "@tanstack/react-query";

import client from "@/api/client";

export const SECURITY_FEE_KEY = ["partner", "security-fee"];

/** { required, amountPaise, status: "unpaid" | "paid", paidAt, method } */
export function useSecurityFee({ enabled = true } = {}) {
  return useQuery({
    queryKey: SECURITY_FEE_KEY,
    queryFn: () => client.get("/partner/security-fee"),
    enabled,
  });
}

/** True when the fee stands between this rider and going online. */
export const feeDue = (fee) => Boolean(fee?.required && fee.status !== "paid");

export const feeAmountLabel = (fee) => `₹${Math.round((fee?.amountPaise ?? 100000) / 100).toLocaleString("en-IN")}`;

/** Opens the checkout page in the browser. Throws the API error (e.g. ALREADY_PAID) if it can't. */
export async function startFeeCheckout() {
  const { url } = await client.post("/partner/security-fee/checkout");
  await Linking.openURL(url);
}
