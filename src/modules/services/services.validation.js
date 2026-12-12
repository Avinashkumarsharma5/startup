export function validateCategoryInput(value) {
  const name = String(value?.name || "").trim();
  const slug = String(value?.slug || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!name) return "Category name is required.";
  if (!slug) return "A valid category slug is required.";
  if (slug.length > 80) return "Category slug is too long.";
  return "";
}

export function validateServiceInput(value) {
  if (!String(value?.name || "").trim()) return "Service name is required.";
  if (!value?.categoryId) return "A parent category is required.";
  if (!String(value?.slug || "").trim()) return "Service slug is required.";
  if (value?.basePrice != null && (!Number.isFinite(Number(value.basePrice)) || Number(value.basePrice) < 0)) return "Base price is invalid.";
  return "";
}
