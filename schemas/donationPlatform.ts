import { defineField, defineType } from "sanity";

export default defineType({
  name: "donationPlatform",
  title: "Donation Platform",
  type: "document",
  fields: [
    defineField({
      name: "title",
      title: "Platform Name",
      type: "string",
      description: 'Examples: "Zeffy", "LaunchGood", "GoFundMe", "Facebook".',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "slug",
      title: "Key",
      type: "slug",
      options: {
        source: "title",
        maxLength: 48,
      },
      description:
        'Stable identifier (e.g., "zeffy", "launchgood", "gofundme", "facebook").',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "subtitle",
      title: "Card Subtitle",
      type: "string",
      description:
        'Optional short subtitle shown on the platform card (e.g., "Community giving page").',
    }),
    defineField({
      name: "badge",
      title: "Card Badge",
      type: "string",
      description:
        'Optional pill label shown above the platform title (defaults to "Campaign").',
    }),
    defineField({
      name: "order",
      title: "Display Order (Lower = First)",
      type: "number",
      initialValue: 100,
      validation: (rule) => rule.integer().min(0),
    }),
  ],
  preview: {
    select: {
      title: "title",
      slug: "slug.current",
      order: "order",
    },
    prepare({ title, slug, order }) {
      return {
        title: title || "Untitled platform",
        subtitle: `[#${order ?? 100}] ${slug || "no-key"}`,
      };
    },
  },
});
