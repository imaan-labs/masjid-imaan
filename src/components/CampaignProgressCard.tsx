"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { isZeffyUrl, ZeffyButton } from "@/src/components/ZeffyModal";
import { scrollToHomeSection } from "@/src/lib/browser";
import {
  CAMPAIGN_ZEFFY_URL,
  FEATURED_CAMPAIGN_QUERY,
  getSanityClient,
  resolveFeaturedCampaign,
  type CampaignDocument,
  type CampaignProgress,
} from "@/src/lib/sanity";

function money(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function CampaignProgressCard({
  compact = false,
  showMoreWays = true,
  campaign: campaignProp,
}: {
  compact?: boolean;
  showMoreWays?: boolean;
  campaign?: CampaignProgress | null;
}) {
  const [fetchedCampaign, setFetchedCampaign] =
    useState<CampaignProgress | null>(null);
  const campaign = campaignProp !== undefined ? campaignProp : fetchedCampaign;

  useEffect(() => {
    if (campaignProp !== undefined) return;
    let cancelled = false;
    getSanityClient()
      .fetch<CampaignDocument | null>(FEATURED_CAMPAIGN_QUERY)
      .then((document) => {
        const resolved = resolveFeaturedCampaign(document);
        if (!cancelled) setFetchedCampaign(resolved);
      })
      .catch(() => {
        if (!cancelled) setFetchedCampaign(null);
      });
    return () => {
      cancelled = true;
    };
  }, [campaignProp]);

  if (!campaign) return null;

  const funded =
    campaign.goalAmount > 0
      ? Math.max(
          0,
          Math.round((campaign.raisedAmount / campaign.goalAmount) * 1000) / 10,
        )
      : 0;
  const barWidth = Math.min(100, funded);
  const remaining = Math.max(0, campaign.goalAmount - campaign.raisedAmount);
  const donationUrl = campaign?.donationUrl || CAMPAIGN_ZEFFY_URL;
  const isZeffy = campaign.platformKey === "zeffy" || isZeffyUrl(donationUrl);
  const ctaLabel = isZeffy
    ? "Give via Zeffy →"
    : `Give on ${campaign.platformTitle} →`;

  return (
    <article
      className={`relative overflow-hidden rounded-2xl border-2 border-amber-400/80 bg-gradient-to-r from-amber-50/90 via-white to-orange-50/60 text-slate-900 shadow-md ${
        compact ? "px-4 py-2.5 sm:px-5 sm:py-3" : "px-5 py-4 sm:px-6 sm:py-4"
      }`}
    >
      <div
        className={`flex flex-col ${
          compact
            ? "gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-5"
            : "gap-4 lg:flex-row lg:items-center lg:justify-between"
        }`}
      >
        <div className="min-w-0 flex-1">
          <div
            className={`flex flex-wrap items-center gap-2 ${
              compact ? "mb-0.5" : "mb-1"
            }`}
          >
            <span className="inline-flex animate-pulse items-center gap-1.5 rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white shadow-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
              Urgent Appeal
            </span>
            {campaign.deadline ? (
              <span className="rounded-full bg-amber-200/70 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                ⏳ Deadline: {campaign.deadline}
              </span>
            ) : null}
            {compact ? (
              <h3 className="text-base font-extrabold leading-tight text-slate-900 sm:text-lg">
                {campaign.title}
              </h3>
            ) : null}
          </div>

          {!compact ? (
            <>
              <h2 className="text-lg font-extrabold leading-tight text-slate-900 sm:text-xl">
                {campaign.title}
              </h2>
              {campaign.description ? (
                <p className="mt-0.5 line-clamp-1 text-xs text-slate-600 sm:line-clamp-2 sm:text-sm">
                  {campaign.description}
                </p>
              ) : null}
            </>
          ) : null}

          {campaign.showProgressBar ? (
            <div className={compact ? "mt-1.5" : "mt-2.5"}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs font-semibold text-slate-900">
                <p>
                  {money(campaign.raisedAmount)} Raised of{" "}
                  {money(campaign.goalAmount)} ({funded}% Funded)
                </p>
                <p className="text-red-700">
                  {money(remaining)} Remaining Needed
                </p>
              </div>
              <div
                className={`overflow-hidden rounded-full bg-slate-200 ${
                  compact ? "mt-1.5 h-2" : "mt-2.5 h-2.5"
                }`}
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(barWidth)}
                aria-label={`${funded}% funded`}
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 to-red-600"
                  style={{ width: `${barWidth}%` }}
                />
              </div>
            </div>
          ) : null}
        </div>

        <div
          className={`flex shrink-0 gap-2 ${
            compact
              ? "w-full sm:w-auto"
              : "w-full flex-col sm:flex-row lg:w-auto lg:flex-col xl:flex-row"
          }`}
        >
          {isZeffy ? (
            <ZeffyButton
              href={donationUrl}
              className={`inline-flex items-center justify-center whitespace-nowrap rounded-xl bg-brand-dark px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#24282d] ${
                compact
                  ? "w-full sm:w-auto"
                  : "sm:flex-1 lg:flex-none xl:flex-1"
              }`}
            >
              {ctaLabel}
            </ZeffyButton>
          ) : (
            <a
              href={donationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center justify-center whitespace-nowrap rounded-xl bg-brand-dark px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#24282d] ${
                compact
                  ? "w-full sm:w-auto"
                  : "sm:flex-1 lg:flex-none xl:flex-1"
              }`}
            >
              {ctaLabel}
            </a>
          )}
          {showMoreWays ? (
            <Link
              href="/#donate"
              onClick={(event) => scrollToHomeSection(event, "donate")}
              className="inline-flex items-center justify-center whitespace-nowrap rounded-xl border border-amber-300 bg-white px-4 py-2 text-xs font-bold text-slate-900 transition hover:bg-amber-50 sm:flex-1 lg:flex-none xl:flex-1"
            >
              More Ways →
            </Link>
          ) : null}
        </div>
      </div>
    </article>
  );
}
