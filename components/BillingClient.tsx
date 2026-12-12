"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck, Unlock } from "lucide-react";
import type { BillingPolicyView, ProductCatalogView } from "@/db/queries";
import { formatNgnFromKobo } from "@/lib/payments/verify";

interface BillingClientProps {
  policy: BillingPolicyView;
  product: ProductCatalogView;
  isSignedIn: boolean;
  hasActiveEntitlement: boolean;
  paystackConfigured: boolean;
  flutterwaveConfigured: boolean;
}

/**
 * NGN Billing & Launch Open Access screen.
 * Respects admin paywallEnabled feature flag and routes Paystack/Flutterwave checkout
 * strictly through server-authoritative /api/billing/checkout.
 */
export function BillingClient({
  policy,
  product,
  isSignedIn,
  hasActiveEntitlement,
  paystackConfigured,
  flutterwaveConfigured,
}: BillingClientProps) {
  const router = useRouter();
  const [loadingProvider, setLoadingProvider] = useState<"paystack" | "flutterwave" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ngnDisplay = formatNgnFromKobo(product.priceNgnKobo);

  async function startCheckout(provider: "paystack" | "flutterwave") {
    if (!isSignedIn) {
      router.push("/auth?next=/billing");
      return;
    }

    setLoadingProvider(provider);
    setError(null);
    try {
      const idempotencyKey =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `benkyo-${Date.now()}`;

      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          productId: product.id,
          idempotencyKey,
        }),
      });
      const data = (await response.json()) as {
        authorizationUrl?: string;
        error?: string;
      };
      if (!response.ok || !data.authorizationUrl) {
        setError(data.error ?? "Unable to initialize NGN checkout right now.");
        return;
      }

      window.location.href = data.authorizationUrl;
    } catch {
      setError("Network error while starting checkout. Please retry.");
    } finally {
      setLoadingProvider(null);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold text-[var(--primary)]">
            <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{policy.paywallEnabled ? "Freemium Unlock (NGN)" : policy.launchPromoLabel}</span>
          </span>
          <span className="font-mono text-sm font-bold text-[var(--text)]">{ngnDisplay}</span>
        </div>

        <h1 className="mt-3 text-2xl font-bold text-[var(--text)]">
          {policy.paywallEnabled
            ? `Unlock Days 7-60 (${ngnDisplay})`
            : "Full 60-Day Access Currently Open Free"}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {policy.paywallEnabled
            ? "Module 1 (Days 1-6) remains free permanently. Full NGN unlock grants lifetime access to Modules 2-12, unlimited smart memory reviews, and Guren AI Roleplay across all 60 days."
            : "During our initial 3-month launch window, all 60 daily lessons, Kana Lab, and Guren AI Roleplay are open free so learners can explore the full journey. Standard full-programme rate after launch is set in NGN below."}
        </p>

        {!policy.paywallEnabled && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--success)]/40 bg-[var(--success)]/10 p-4">
            <div className="flex items-start gap-2 text-xs text-[var(--text)]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]" />
              <span>
                No payment is needed today. Jump straight into any lesson from Day 1 to Day 60.
              </span>
            </div>
            <Link
              href="/learn"
              className="inline-flex min-h-[40px] items-center rounded-md bg-[var(--success)] px-4 py-1.5 text-xs font-semibold text-white"
            >
              Open All 60 Days
            </Link>
          </div>
        )}

        {hasActiveEntitlement && (
          <div className="mt-4 flex items-center gap-2 rounded-md border border-[var(--success)]/40 bg-[var(--success)]/10 p-4 text-xs font-semibold text-[var(--success)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Your account holds an active Full 60-Day Programme entitlement.</span>
          </div>
        )}
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--text)]">Paystack Checkout (NGN)</h2>
            <span className="text-xs font-semibold text-[var(--primary)]">{ngnDisplay}</span>
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Cards, Nigerian bank transfers, and USSD verified via HMAC SHA-512 webhooks.
          </p>
          <button
            type="button"
            disabled={
              hasActiveEntitlement ||
              !paystackConfigured ||
              !policy.paywallEnabled ||
              loadingProvider === "paystack"
            }
            onClick={() => void startCheckout("paystack")}
            className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-55"
          >
            {loadingProvider === "paystack" && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            <span>
              {hasActiveEntitlement
                ? "Already Unlocked"
                : !policy.paywallEnabled
                  ? "Free During Launch Window"
                  : !paystackConfigured
                    ? "Paystack Awaiting Secret Key"
                    : `Pay ${ngnDisplay} with Paystack`}
            </span>
          </button>
        </section>

        <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--text)]">
              Flutterwave Checkout (NGN)
            </h2>
            <span className="text-xs font-semibold text-[var(--primary)]">{ngnDisplay}</span>
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Local Naira cards, bank transfer, and mobile wallets verified server-side.
          </p>
          <button
            type="button"
            disabled={
              hasActiveEntitlement ||
              !flutterwaveConfigured ||
              !policy.paywallEnabled ||
              loadingProvider === "flutterwave"
            }
            onClick={() => void startCheckout("flutterwave")}
            className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-55"
          >
            {loadingProvider === "flutterwave" && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            <span>
              {hasActiveEntitlement
                ? "Already Unlocked"
                : !policy.paywallEnabled
                  ? "Free During Launch Window"
                  : !flutterwaveConfigured
                    ? "Flutterwave Awaiting Secret Key"
                    : `Pay ${ngnDisplay} with Flutterwave`}
            </span>
          </button>
        </section>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-md border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3 text-xs text-[var(--text)]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]" />
          <span>{error}</span>
        </div>
      )}

      <section className="flex items-start gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-xs text-[var(--text-muted)]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]" aria-hidden="true" />
        <div>
          <p className="font-semibold text-[var(--text)]">
            Server-Authoritative NGN Pricing & Launch Feature Flag
          </p>
          <p className="mt-0.5">
            Prices are fetched strictly from Neon PostgreSQL (`full_course_60d`, {ngnDisplay}),
            and entitlement gating can be switched on or off anytime from the{" "}
            <Link href="/admin" className="font-semibold text-[var(--primary)] hover:underline">
              Admin Dashboard
            </Link>
            .
          </p>
        </div>
      </section>
    </div>
  );
}
