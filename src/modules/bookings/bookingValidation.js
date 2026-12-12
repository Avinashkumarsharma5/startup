export function validateBookingCreation(value) {
  if (!String(value?.service || "").trim()) return "Select a service.";
  if (!String(value?.address || "").trim()) return "Enter the full service address.";
  if (!String(value?.district || "").trim()) return "Select a district.";
  if (!value?.date) return "Select a preferred date.";
  if (value.latitude != null && (!Number.isFinite(Number(value.latitude)) || Number(value.latitude) < -90 || Number(value.latitude) > 90)) return "Latitude is invalid.";
  if (value.longitude != null && (!Number.isFinite(Number(value.longitude)) || Number(value.longitude) < -180 || Number(value.longitude) > 180)) return "Longitude is invalid.";
  return "";
}
