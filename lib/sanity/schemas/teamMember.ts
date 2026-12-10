import { defineField, defineType } from "sanity";

export const teamMemberSchema = defineType({
  name: "teamMember",
  title: "Partners Board",
  type: "document",
  fields: [
    defineField({ name: "isVisible", title: "Show on website / Sitede göster", type: "boolean", initialValue: true, description: "Turn off to hide this person from both website languages. The CMS record stays available." }),
    defineField({
      name: "name",
      title: "Full Name",
      type: "string",
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: "title",
      title: "Role / Area",
      type: "string",
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: "region",
      title: "Region",
      type: "string",
      options: {
        list: [
          { title: "US", value: "US" },
          { title: "TR", value: "TR" },
        ],
      },
    }),
    defineField({
      name: "bio",
      title: "Bio",
      type: "text",
      rows: 3,
    }),
    defineField({ name: "imagePartners", title: "Website portrait / Web sitesi fotoğrafı", type: "image", options: { hotspot: true }, description: "Shared by ENG and TR. This image is used on the Partners Board; the Photo field below is a fallback." }),
    defineField({
      name: "image",
      title: "Photo",
      type: "image",
      options: { hotspot: true },
      description: "Primary portrait used on the Partners Board page.",
    }),
    defineField({
      name: "linkedIn",
      title: "LinkedIn URL",
      type: "url",
    }),
    defineField({
      name: "order",
      title: "Display Order",
      type: "number",
      description: "Lower numbers appear first",
    }),
  ],
  preview: {
    select: {
      title: "name",
      subtitle: "title",
      media: "image",
    },
  },
});
