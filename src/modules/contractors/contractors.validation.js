export function validateContractorTeam(value) {
  if (!String(value?.name || "").trim()) return "Team name is required.";
  if (!String(value?.teamType || "").trim()) return "Team type is required.";
  if (!Number.isInteger(Number(value?.capacity)) || Number(value.capacity) < 1) return "Team capacity is invalid.";
  return "";
}
