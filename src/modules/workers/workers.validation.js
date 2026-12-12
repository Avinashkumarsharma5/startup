export function validateWorkerService(value) {
  if (!value?.serviceId) return "Select a service.";
  if (value.experienceYears != null && (!Number.isInteger(Number(value.experienceYears)) || Number(value.experienceYears) < 0)) return "Experience is invalid.";
  if (value.minBookingAmount != null && (!Number.isFinite(Number(value.minBookingAmount)) || Number(value.minBookingAmount) < 0)) return "Minimum booking amount is invalid.";
  return "";
}
