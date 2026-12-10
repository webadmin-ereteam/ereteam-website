import { defineField, type DocumentDefinition, type FieldDefinition } from "sanity";

/** English fields retain their names so existing documents, APIs and drafts keep working. */
export function withTranslations<T extends DocumentDefinition>(schema: T, names: string[]): DocumentDefinition {
  const localizable = new Set(names);
  const translatedFields = schema.fields.filter((field) => localizable.has(field.name)).map((field) => ({
    ...field,
    group: undefined,
    validation: undefined,
    initialValue: undefined,
    // Translated taxonomies are free text; the English taxonomy remains the filter key.
    ...(field.type === "string" ? { options: undefined } : {}),
  } as FieldDefinition));
  return {
    ...schema,
    groups: [{ name: "en", title: "ENG · English", default: true }, { name: "tr", title: "TR · Türkçe" }, { name: "shared", title: "Shared · Ortak" }],
    fields: [
      ...schema.fields.map((field) => ({ ...field, group: localizable.has(field.name) ? "en" : "shared" })),
      defineField({ name: "tr", title: "Türkçe içerik", type: "object", group: "tr", validation: (Rule) => Rule.required().warning("Türkçe yayında kullanılacak alanları doldurun."), description: "Türkçe sitede bu alanlar kullanılır. Boş alanlar yayımlanmış içeriğin mevcut çevirisine döner. İsimler, görseller, teknoloji adları ve sıralama iki dilde ortaktır. Sertifika veya mevzuata uyum taahhüdü eklemeyin.", fields: translatedFields }),
    ],
  };
}
