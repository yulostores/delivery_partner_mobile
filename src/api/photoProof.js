// MOCK: no backend endpoint yet.
//
// Photo proof for a trip (spec Flow 3): the sealed bag at pickup ("pick") and the bag at the door
// ("drop"). yulo_backend has no photo upload: verify-pickup takes only the OTP and packaging
// checklist, and deliver takes the doorstep code. So the photo stays on this phone, in memory,
// and is never sent and never holds up those calls (rules §1.4).
//
// Kept per order and per step, so leaving to Home and resuming the trip still shows the photo.
// A newly accepted order clears the previous order's photos (spec: "Photos reset when a new
// order is accepted"). When an upload endpoint exists, upload in the background from
// setProof() and keep the exports; no screen should change.
//
// A value is { uri, takenAt, coords } for a photo, or { skip: reason, at } for a skip.

import { useSyncExternalStore } from "react";

let proofs = {}; // `${orderId}:${kind}` → value
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const keyOf = (orderId, kind) => `${orderId}:${kind}`;

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getProof(orderId, kind) {
  return proofs[keyOf(orderId, kind)] ?? null;
}

/** The photo (or skip) for this order and step; re-renders when it changes. */
export function useProof(orderId, kind) {
  const read = () => getProof(orderId, kind);
  return useSyncExternalStore(subscribe, read, read);
}

export function setProof(orderId, kind, value) {
  proofs = { ...proofs, [keyOf(orderId, kind)]: value };
  emit();
}

/** Drops every photo that isn't this order's. Called when an order is accepted. */
export function resetProofsFor(orderId) {
  const prefix = `${orderId}:`;
  proofs = Object.fromEntries(Object.entries(proofs).filter(([k]) => k.startsWith(prefix)));
  emit();
}
