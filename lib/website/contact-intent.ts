const services: Record<string, string> = {
  finance: "Financial Performance & Intelligence",
  data: "Data, Cloud & AI",
  marketing: "Marketing Intelligence",
};

export function serviceInterest(value: string | null) {
  return value && Object.hasOwn(services, value) ? services[value] : undefined;
}

const productInterests: Record<string, string> = {
  obserian: "Obserian (Data Governance)",
  pharmeta: "Pharmeta (Product Data Management)",
  maturytics: "Maturytics (Data Maturity)",
};

export function productCode(product: string | null) {
  const key = product?.toLowerCase();
  return key && Object.hasOwn(productInterests, key) ? key : undefined;
}

export function productInterest(product: string | null): string | undefined {
  const key = productCode(product);
  return key ? productInterests[key] : undefined;
}

export function productFromInterest(interest: string) {
  return Object.keys(productInterests).find(key => productInterests[key] === interest);
}

export function productContactPath(name: string): string {
  const product = productCode(name);
  return product ? `/contact?product=${product}` : "/contact";
}

export const careerTopic = "Careers / Employment";
export function applicationPath(title?: string) {
  const params = new URLSearchParams({ topic: "careers" });
  if (title?.trim()) params.set("position", title.trim().slice(0, 160));
  return "/contact?" + params;
}
