import { defineField, defineType } from "sanity";

export default defineType({
  name: "campaign",
  title: "Campaign",
  type: "document",
  fields: [
    defineField({
      name: "title",
      title: "Title",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "shortLabel",
      title: "Short Label (Kiosk QR)",
      type: "string",
      description:
        'Optional compact label for Kiosk QR tiles (e.g., "Property", "Iftar"). Leave blank to show only the platform name.',
    }),
    defineField({
      name: "platform",
      title: "Platform",
      type: "reference",
      to: [{ type: "donationPlatform" }],
      description:
        "Choose a donation platform, or create/remove platforms under Donation Platform.",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "status",
      title: "Campaign Status",
      type: "string",
      options: {
        list: [
          { title: "Active (Visible on Website & Kiosk)", value: "active" },
          { title: "Inactive (Hidden / Archived in CMS)", value: "inactive" },
        ],
        layout: "radio",
      },
      initialValue: "active",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "showOnKiosk",
      title: "Show on Kiosk",
      type: "boolean",
      description:
        "Display a QR code for this campaign in the Masjid Kiosk Ways to Give panel.",
      initialValue: true,
    }),
    defineField({
      name: "priority",
      title: "Display Priority (Lower = Higher Up)",
      type: "number",
      description:
        "Set a lower number (e.g., 1, 2, 3) to list this campaign first within its platform and on the Kiosk. Default is 100.",
      initialValue: 100,
      validation: (rule) => rule.integer().min(0),
    }),
    defineField({
      name: "description",
      title: "Description",
      type: "text",
      rows: 3,
    }),
    defineField({
      name: "deadline",
      title: "Deadline",
      type: "string",
      description:
        'Optional target, such as "Nov 30, 2026" or "Urgent Appeal".',
    }),
    defineField({
      name: "scope",
      title: "Scope",
      type: "string",
      options: {
        list: [
          { title: "Masjid", value: "masjid" },
          { title: "Org", value: "org" },
          { title: "Both", value: "both" },
        ],
        layout: "radio",
      },
      initialValue: "both",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "goalAmount",
      title: "Goal Amount",
      type: "number",
      description:
        "Manual aggregate entered by an editor. Leave donor-platform totals in Zeffy or Donorbox.",
    }),
    defineField({
      name: "raisedAmount",
      title: "Raised Amount",
      type: "number",
      description:
        "Manual aggregate entered by an editor. Leave donor-platform totals in Zeffy or Donorbox.",
    }),
    defineField({
      name: "showProgressBar",
      title: "Show Progress Bar",
      type: "boolean",
      description:
        "Publish the manual totals on the website when Featured is enabled. Turn this off to keep those figures private.",
      initialValue: true,
    }),
    defineField({
      name: "donationUrl",
      title: "Donation URL",
      type: "url",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "isFeatured",
      title: "Featured",
      type: "boolean",
      description:
        "Only the featured campaign displays the progress bar banner on the website and kiosk.",
      initialValue: false,
    }),
  ],
  preview: {
    select: {
      title: "title",
      platformTitle: "platform.title",
      status: "status",
      isFeatured: "isFeatured",
      priority: "priority",
    },
    prepare({ title, platformTitle, status, isFeatured, priority }) {
      const state = status === "inactive" ? "[INACTIVE]" : "[ACTIVE]";
      const featured = isFeatured ? " ★ Featured" : "";
      const platform = platformTitle ? ` · ${platformTitle}` : "";
      return {
        title: title || "Untitled campaign",
        subtitle: `[#${priority ?? 100}] ${state}${platform}${featured}`,
      };
    },
  },
});
