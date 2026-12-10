const productInterests: Record<string, string> = {
  obserian: "Obserian (Data Governance)",
  pharmeta: "Pharmeta (Product Data Management)",
  maturytics: "Maturytics (Data Maturity)",
};

export function productInterest(product: string | null): string | undefined {
  return product ? productInterests[product.toLowerCase()] : undefined;
}

export function productContactPath(name: string): string {
  const product = name.toLowerCase();
  return productInterests[product] ? `/contact?product=${product}` : "/contact";
}
