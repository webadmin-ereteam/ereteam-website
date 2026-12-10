import { localizeStructuredData } from "@/lib/website/structured-locale";
import type { SiteLocale } from "@/lib/website/locales";
type JsonLdProps = {
  locale?: SiteLocale;
  data: Record<string, unknown> | Array<Record<string, unknown>>;
};

export default function JsonLd({ data, locale = "en" }: JsonLdProps) {
  const schemas = Array.isArray(data) ? data : [data];
  return schemas.map((schema, index) => (
    <script
      key={index}
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(localizeStructuredData(schema, locale)).replace(/</g, "\\u003c"),
      }}
    />
  ));
}
