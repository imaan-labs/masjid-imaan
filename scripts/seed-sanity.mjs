/**
 * Idempotent seed for Sanity project zy8zabah / production.
 *
 * PowerShell:
 *   $env:SANITY_WRITE_TOKEN="your-write-token"
 *   npm run seed
 *
 * cmd:
 *   set SANITY_WRITE_TOKEN=your-write-token
 *   npm run seed
 *
 * macOS / Linux:
 *   SANITY_WRITE_TOKEN=your-write-token npm run seed
 */
import { createClient } from "@sanity/client";

const token = process.env.SANITY_WRITE_TOKEN;

if (!token) {
  console.error(
    "Set SANITY_WRITE_TOKEN to a Sanity API token with Editor access, then run this script again.",
  );
  process.exit(1);
}

const client = createClient({
  projectId: "zy8zabah",
  dataset: "production",
  apiVersion: "2024-01-01",
  token,
  useCdn: true,
});

const boardMembers = [
  { name: "Haziq Hassan", role: "Director", order: 1 },
  { name: "Musab Muhammad Jafri", role: "Director", order: 2 },
  { name: "Syed Ashar Ali", role: "Director", order: 3 },
  { name: "Mohammed Iqbal Shirol", role: "Director", order: 4 },
  { name: "Ahmed AbdulWakeel", role: "Director", order: 5 },
  { name: "Zeeshan Khan", role: "Director", order: 6 },
];

function slug(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const donationPlatforms = [
  {
    id: "donationPlatform-zeffy",
    title: "Zeffy",
    slug: "zeffy",
    subtitle: "0% platform fee · One-time or recurring",
    badge: "Recommended • 100% to Masjid",
    order: 1,
  },
  {
    id: "donationPlatform-launchgood",
    title: "LaunchGood",
    slug: "launchgood",
    subtitle: "Help buy land for the masjid",
    badge: "Campaign",
    order: 2,
  },
  {
    id: "donationPlatform-gofundme",
    title: "GoFundMe",
    slug: "gofundme",
    subtitle: "Community giving page",
    badge: "Campaign",
    order: 3,
  },
  {
    id: "donationPlatform-facebook",
    title: "Facebook",
    slug: "facebook",
    subtitle: "Give through Facebook",
    badge: "Campaign",
    order: 4,
  },
];

const documents = [
  ...donationPlatforms.map((platform) => ({
    _id: platform.id,
    _type: "donationPlatform",
    title: platform.title,
    slug: { _type: "slug", current: platform.slug },
    subtitle: platform.subtitle,
    badge: platform.badge,
    order: platform.order,
  })),
  ...boardMembers.map((member) => ({
    _id: `boardMember-${slug(member.name)}`,
    _type: "boardMember",
    name: member.name,
    role: member.role,
    order: member.order,
  })),
  {
    _id: "general-sadaqah-campaign",
    _type: "campaign",
    title: "General Sadaqah & Capital Building Fund",
    platform: { _type: "reference", _ref: "donationPlatform-zeffy" },
    status: "active",
    showOnKiosk: true,
    priority: 1,
    scope: "both",
    goalAmount: 100000,
    raisedAmount: 25000,
    showProgressBar: true,
    donationUrl: "https://www.zeffy.com/",
  },
  {
    _id: "prayer-settings",
    _type: "prayerSettings",
    title: "Current Daily Schedule",
    fajr: "6:15 AM",
    dhuhr: "1:30 PM",
    asr: "5:00 PM",
    maghrib: "Sunset + 5 min",
    isha: "8:30 PM",
    jumuahFirstLecture: "1:15 PM",
    jumuahFirstKhutbah: "1:30 PM",
    jumuahFirstSalah: "1:50 PM",
    jumuahSecondLecture: "2:15 PM",
    jumuahSecondKhutbah: "2:30 PM",
    jumuahSecondSalah: "2:50 PM",
  },
];

for (const document of documents) {
  await client.createOrReplace(document);
  console.log(`upserted: ${document._id}`);
}

console.log("Seed complete.");
