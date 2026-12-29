"use client";

import { useEffect, useMemo, useState } from "react";
import CampaignProgressCard from "@/src/components/CampaignProgressCard";
import { DonorboxButton } from "@/src/components/DonorboxModal";
import { ZeffyButton } from "@/src/components/ZeffyModal";
import { copyText, normalizeUrl } from "@/src/lib/browser";
import {
  ACTIVE_CAMPAIGNS_QUERY,
  AMAZON_AFFILIATE_URL,
  GENERAL_ZEFFY_URL,
  getSanityClient,
  groupCampaignsByPlatform,
  resolveActiveCampaigns,
  toCampaignProgress,
  type ActiveCampaign,
  type CampaignDocument,
} from "@/src/lib/sanity";

const zelleAccounts = [
  { label: "Operations", email: "donate@imaanmasjid.org" },
  { label: "Property Acquisition", email: "helpbuild@imaanmasjid.org" },
];

const cardClass =
  "flex flex-col rounded-3xl border border-brand-gold bg-white p-8 text-slate-900 shadow-sm transition-all duration-300 hover:shadow-xl";
const buttonClass =
  "mt-6 inline-flex w-fit rounded-xl bg-brand-dark px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#24282d]";
const badgeClass =
  "w-fit rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-bold text-slate-800";

export default function Features() {
  const [copied, setCopied] = useState<string | null>(null);
  const [campaigns, setCampaigns] = useState<ActiveCampaign[]>([]);
  const [campaignsLoaded, setCampaignsLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getSanityClient()
      .fetch<CampaignDocument[] | null>(ACTIVE_CAMPAIGNS_QUERY)
      .then((documents) => {
        if (!cancelled) {
          setCampaigns(resolveActiveCampaigns(documents));
          setCampaignsLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCampaigns([]);
          setCampaignsLoaded(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const featuredCampaign = useMemo(() => {
    if (!campaignsLoaded) return null;
    const featured = campaigns.find((campaign) => campaign.isFeatured);
    return featured ? toCampaignProgress(featured) : null;
  }, [campaigns, campaignsLoaded]);

  const zeffyLinks = useMemo(() => {
    const items = [
      { id: "zeffy-ops", label: "Operations", href: GENERAL_ZEFFY_URL },
    ];
    const seen = new Set([normalizeUrl(GENERAL_ZEFFY_URL)]);
    for (const campaign of campaigns) {
      if (campaign.platform.key !== "zeffy") continue;
      const key = normalizeUrl(campaign.donationUrl);
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        id: campaign._id,
        label: campaign.title,
        href: campaign.donationUrl,
      });
    }
    return items;
  }, [campaigns]);

  const otherPlatformGroups = useMemo(
    () =>
      groupCampaignsByPlatform(
        campaigns.filter((campaign) => campaign.platform.key !== "zeffy"),
      ),
    [campaigns],
  );

  const secondaryGridClass =
    otherPlatformGroups.length === 1
      ? "mt-4 grid gap-4 lg:grid-cols-1"
      : otherPlatformGroups.length === 2
        ? "mt-4 grid gap-4 lg:grid-cols-2"
        : "mt-4 grid gap-4 lg:grid-cols-3";

  async function copyEmail(email: string) {
    if (!(await copyText(email))) return;
    setCopied(email);
    window.setTimeout(() => {
      setCopied((current) => (current === email ? null : current));
    }, 2000);
  }

  return (
    <section id="donate" className="scroll-mt-24">
      <div className="mx-auto w-full max-w-7xl px-4 pb-2 pt-4 sm:px-6 lg:px-8">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            For Your Scales
          </h2>
          <p className="mt-3 text-base leading-7 text-slate-600">
            Your contributions directly support daily prayers, educational
            programs, and the permanent masjid facility.
          </p>
        </div>

        {featuredCampaign ? (
          <div className="mt-6">
            <CampaignProgressCard
              compact
              showMoreWays={false}
              campaign={featuredCampaign}
            />
          </div>
        ) : null}

        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          <article className={cardClass}>
            <p className={badgeClass}>Fast & Recurring</p>
            <h3 className="mt-4 text-xl font-bold tracking-tight">
              Quick Donate
            </h3>
            <p className="mt-1 text-sm font-medium text-slate-500">Donorbox</p>
            <p className="mt-3 flex-1 text-sm leading-6 text-slate-600">
              Give immediately via debit/credit card or ACH, or set up monthly
              support — with options to direct your gift to Operations or
              Property Acquisition.
            </p>
            <DonorboxButton className={buttonClass}>
              Quick Donate (Card/ACH) ⚡
            </DonorboxButton>
          </article>

          <article className={cardClass}>
            <p className="w-fit rounded-full border border-brand-gold/40 bg-brand-gold/15 px-3 py-1 text-xs font-bold text-brand-gold">
              Recommended • 100% to Masjid
            </p>
            <h3 className="mt-4 text-xl font-bold tracking-tight">Zeffy</h3>
            <p className="mt-1 text-sm font-medium text-slate-500">
              0% platform fee · One-time or recurring
            </p>
            <p className="mt-3 flex-1 text-sm leading-6 text-slate-600">
              Covers transaction fees so every cent supports the masjid. Give
              once or set up recurring support.
            </p>
            <ul className="mt-6 space-y-3">
              {zeffyLinks.map((campaign) => (
                <li
                  key={campaign.id}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <p className="text-sm font-semibold text-slate-900">
                    {campaign.label}
                  </p>
                  <ZeffyButton
                    href={campaign.href}
                    className="inline-flex shrink-0 rounded-xl bg-brand-dark px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#24282d]"
                  >
                    Give via Zeffy →
                  </ZeffyButton>
                </li>
              ))}
            </ul>
          </article>

          <article className={cardClass}>
            <p className={badgeClass}>Direct & Fee-Free</p>
            <h3 className="mt-4 text-xl font-bold tracking-tight">
              Bank Transfer
            </h3>
            <p className="mt-1 text-sm font-medium text-slate-500">Zelle</p>
            <ul className="mt-4 flex-1 space-y-4">
              {zelleAccounts.map((account) => {
                const isCopied = copied === account.email;
                return (
                  <li key={account.email}>
                    <p className="text-sm font-semibold text-slate-900">
                      {account.label}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className="text-sm text-slate-600">
                        {account.email}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyEmail(account.email)}
                        className="rounded-xl border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-bold text-slate-800 transition-all hover:bg-brand-dark hover:text-white"
                        aria-label={`Copy ${account.email}`}
                      >
                        {isCopied ? "Copied!" : "Copy"}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="sr-only" aria-live="polite">
              {copied ? `Copied ${copied}` : ""}
            </p>
            <p className="mt-4 text-sm leading-6 text-slate-600">
              Mail a check or confirm a pledge at{" "}
              <a
                href="mailto:info@imaanmasjid.org"
                className="font-semibold text-slate-900"
              >
                info@imaanmasjid.org
              </a>
              .
            </p>
          </article>
        </div>

        {otherPlatformGroups.length > 0 ? (
          <div className={secondaryGridClass}>
            {otherPlatformGroups.map((group) => {
              const single =
                group.campaigns.length === 1 ? group.campaigns[0] : null;
              return (
                <article key={group.platform.key} className={cardClass}>
                  <p className={badgeClass}>{group.platform.badge}</p>
                  <h3 className="mt-4 text-xl font-bold tracking-tight">
                    {group.platform.title}
                  </h3>
                  <p className="mt-1 text-sm font-medium text-slate-500">
                    {single ? single.title : group.platform.subtitle}
                  </p>
                  {single ? (
                    <>
                      <p className="mt-3 flex-1 text-sm leading-6 text-slate-600">
                        {single.description ||
                          `Support ${single.title} through ${group.platform.title}.`}
                      </p>
                      <a
                        href={single.donationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonClass}
                      >
                        Give on {group.platform.title} →
                      </a>
                    </>
                  ) : (
                    <ul className="mt-6 flex-1 space-y-3">
                      {group.campaigns.map((campaign) => (
                        <li
                          key={campaign._id}
                          className="flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900">
                              {campaign.title}
                            </p>
                            {campaign.description ? (
                              <p className="line-clamp-1 text-xs text-slate-500">
                                {campaign.description}
                              </p>
                            ) : null}
                          </div>
                          <a
                            href={campaign.donationUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex shrink-0 rounded-xl bg-brand-dark px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#24282d]"
                          >
                            Give on {group.platform.title} →
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              );
            })}
          </div>
        ) : null}

        <article className="mt-4 flex flex-col gap-4 rounded-3xl border border-brand-gold bg-white p-8 text-slate-900 shadow-sm transition-all duration-300 hover:shadow-xl sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-bold tracking-tight text-slate-900">
              🛒 Support via Amazon Purchases
            </h3>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">
              Shop through our official affiliate link at no additional cost to
              you, and Amazon will contribute a percentage of eligible purchases
              to IMAAN.
            </p>
          </div>
          <a
            href={AMAZON_AFFILIATE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 rounded-xl bg-brand-dark px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#24282d]"
          >
            Shop on Amazon →
          </a>
        </article>
      </div>
    </section>
  );
}
