/**
 * One-time, non-destructive seed for Donation Platforms and active campaigns
 * in Sanity project zy8zabah / production.
 *
 * - Creates the 4 default Donation Platforms if they don't exist.
 * - Patches the existing live `general-sadaqah-campaign` ("Property Acquisition")
 *   without overwriting its title, description, deadline, or raised/goal totals.
 * - Creates the LaunchGood, GoFundMe, and Facebook campaigns if they don't exist.
 * - Does NOT touch `prayerSettings` or `boardMember` documents.
 *
 * PowerShell:
 *   $env:SANITY_WRITE_TOKEN="your-write-token"
 *   npm run seed:campaigns
 *
 * cmd:
 *   set SANITY_WRITE_TOKEN=your-write-token
 *   npm run seed:campaigns
 *
 * macOS / Linux:
 *   SANITY_WRITE_TOKEN=your-write-token npm run seed:campaigns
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
  useCdn: false,
});

const donationPlatforms = [
  {
    _id: "donationPlatform-zeffy",
    _type: "donationPlatform",
    title: "Zeffy",
    slug: { _type: "slug", current: "zeffy" },
    subtitle: "0% platform fee · One-time or recurring",
    badge: "Recommended • 100% to Masjid",
    order: 1,
  },
  {
    _id: "donationPlatform-launchgood",
    _type: "donationPlatform",
    title: "LaunchGood",
    slug: { _type: "slug", current: "launchgood" },
    subtitle: "Help buy land for the masjid",
    badge: "Property Campaign",
    order: 2,
  },
  {
    _id: "donationPlatform-gofundme",
    _type: "donationPlatform",
    title: "GoFundMe",
    slug: { _type: "slug", current: "gofundme" },
    subtitle: "Community giving page",
    badge: "Property Campaign",
    order: 3,
  },
  {
    _id: "donationPlatform-facebook",
    _type: "donationPlatform",
    title: "Facebook",
    slug: { _type: "slug", current: "facebook" },
    subtitle: "Give through Facebook",
    badge: "Property Campaign",
    order: 4,
  },
];

const secondaryCampaigns = [
  {
    _id: "campaign-launchgood-property",
    _type: "campaign",
    title: "Help Buy Land for the Masjid",
    platform: { _type: "reference", _ref: "donationPlatform-launchgood" },
    status: "active",
    showOnKiosk: true,
    priority: 10,
    scope: "both",
    description:
      "Support the Melissa land purchase campaign through LaunchGood.",
    donationUrl:
      "https://www.launchgood.com/v4/campaign/help_buying_a_land_for_masjid_in_melissa_tx",
    isFeatured: false,
    showProgressBar: false,
  },
  {
    _id: "campaign-gofundme-property",
    _type: "campaign",
    title: "Property Acquisition Campaign",
    platform: { _type: "reference", _ref: "donationPlatform-gofundme" },
    status: "active",
    showOnKiosk: true,
    priority: 20,
    scope: "both",
    description:
      "Contribute through the GoFundMe campaign for the masjid property effort.",
    donationUrl: "https://giving.gofundme.com/campaign/874507/landing",
    isFeatured: false,
    showProgressBar: false,
  },
  {
    _id: "campaign-facebook-property",
    _type: "campaign",
    title: "Masjid Property Fundraiser",
    platform: { _type: "reference", _ref: "donationPlatform-facebook" },
    status: "active",
    showOnKiosk: true,
    priority: 30,
    scope: "both",
    description:
      "Support the masjid property campaign with a Facebook donation.",
    donationUrl: "https://www.facebook.com/donate/1849137833038335",
    isFeatured: false,
    showProgressBar: false,
  },
];

for (const platform of donationPlatforms) {
  await client.createIfNotExists(platform);
  console.log(`ensured platform: ${platform._id} (${platform.title})`);
}

const existingProperty = await client.getDocument("general-sadaqah-campaign");
if (existingProperty) {
  await client
    .patch("general-sadaqah-campaign")
    .setIfMissing({
      platform: { _type: "reference", _ref: "donationPlatform-zeffy" },
      status: "active",
      showOnKiosk: true,
      shortLabel: "Property",
      priority: 1,
    })
    .commit();
  console.log("patched existing campaign: general-sadaqah-campaign");
}

for (const campaign of secondaryCampaigns) {
  await client.createIfNotExists(campaign);
  console.log(`ensured campaign: ${campaign._id} (${campaign.title})`);
}

console.log("Campaign & platform seed complete.");
