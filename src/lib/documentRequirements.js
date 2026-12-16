// Which KYC documents a rider must have verified. The server decides per rider (default Aadhaar +
// selfie; an admin can make any document required or optional for one rider) and sends the list
// as `requiredDocuments` on GET /partner/onboarding/status and GET /partner/profile. The default
// below is only used while that answer hasn't arrived.

export const DEFAULT_REQUIRED_DOCUMENTS = ["aadhar_card", "profile_photo"];

export const requiredDocumentSet = (requiredDocuments) =>
  new Set(Array.isArray(requiredDocuments) ? requiredDocuments : DEFAULT_REQUIRED_DOCUMENTS);
