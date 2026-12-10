// Rejected documents waiting to be replaced (yulo_backend services/partnerDocuments.service.js):
// a working rider has 3 working days (Monday–Saturday) to upload a new Aadhaar, licence, RC or
// selfie; after that they go offline until they do.

import { DOCUMENT_TYPES } from "@/mocks/fixtures";

const LABEL = Object.fromEntries(DOCUMENT_TYPES.map((d) => [d.type, d.label]));

/** "Mon, 14 Dec" */
export const formatDeadline = (date) =>
  new Date(date).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

/** Required documents rejected with a re-upload deadline, earliest first. */
export function documentsToReplace(documents = []) {
  return documents
    .filter((d) => d.status === "rejected" && d.reuploadBy)
    .map((d) => ({ type: d.type, label: LABEL[d.type] ?? d.type, reason: d.rejectionReason ?? null, reuploadBy: d.reuploadBy }))
    .sort((a, b) => new Date(a.reuploadBy) - new Date(b.reuploadBy));
}

/** The line under a rejected document: the deadline, or that it has passed. */
export function deadlineLine(reuploadBy) {
  if (!reuploadBy) return null;
  return new Date(reuploadBy) <= new Date()
    ? "Time to replace it has run out. Upload a new one to go online again."
    : `Upload a new one by ${formatDeadline(reuploadBy)} to keep taking orders.`;
}
