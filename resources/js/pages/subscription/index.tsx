import { Head, Link, usePage } from '@inertiajs/react';
import { CheckCircle2, Clock } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { BillingNotice } from '@/components/billing/billing-notice';
import { InvoiceList } from '@/components/billing/invoice-list';
import { money } from '@/components/billing/types';
import type {
    BillingProfile,
    Invoice,
    Notice,
    Plan,
} from '@/components/billing/types';
import { useCheckout } from '@/components/billing/use-checkout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';

type Props = {
    currentPlan: string;
    subscriptionStatus: string;
    subscriptionExpiresAt: string | null;
    daysUntilExpiry: number | null;
    plans: Record<string, Plan>;
    usage: Record<string, number>;
    limits: Record<string, number>;
    invoices: Invoice[];
    profile: BillingProfile;
    checkoutReady: boolean;
};

export default function Subscription({
    currentPlan,
    subscriptionStatus,
    subscriptionExpiresAt,
    daysUntilExpiry,
    plans,
    usage,
    limits,
    invoices,
    profile,
    checkoutReady,
}: Props) {
    const { currentOrg } = usePage<{ currentOrg?: { wallet_balance?: number } }>().props;
    const { busy, notice, checkout } = useCheckout();
    const [details, setDetails] = useState({
        billing_email: profile.billing_email ?? '',
        gstin: profile.gstin ?? '',
        address: profile.address ?? '',
    });
    const [saving, setSaving] = useState(false);
    const [profileNotice, setProfileNotice] = useState<Notice | null>(null);

    const isExpiringSoon = daysUntilExpiry !== null && daysUntilExpiry <= 30;
    const isExpired = subscriptionStatus === 'expired' || (daysUntilExpiry !== null && daysUntilExpiry <= 0);
    const isActiveWithLongValidity = subscriptionStatus === 'active' && !isExpiringSoon && !isExpired;

    const annual = plans.annual;
    const price = annual?.amount_paise;
    const validity = annual?.validity_days ?? 365;
    const saveProfile = async (event: FormEvent) => {
        event.preventDefault();
        setSaving(true);
        setProfileNotice(null);
        try {
            await api('/settings/billing/profile', 'PUT', details);
            setProfileNotice({
                type: 'success',
                message: 'Billing profile saved successfully.',
            });
        } catch (error) {
            setProfileNotice({
                type: 'error',
                message: (error as Error).message,
            });
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <Head title="Plan & billing" />
            <div className="w-full min-w-0 max-w-6xl mx-auto space-y-5 p-4 sm:p-6 [overflow-wrap:anywhere]">
                {/* Page Header */}
                <div>
                    <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                        Plan &amp; billing
                    </h1>
                    <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                        Your plan, usage, wallet credits and invoices in one place.
                    </p>
                </div>

                <BillingNotice notice={notice} />
                {!checkoutReady && (
                    <BillingNotice
                        notice={{
                            type: 'error',
                            message:
                                'Online payments are unavailable. Contact your administrator to configure payments.',
                        }}
                    />
                )}

                {/* Amber Renewal Banner */}
                {(isExpiringSoon || isExpired) && (
                    <div className="rounded-xl border border-amber-200/80 bg-amber-50/90 dark:bg-amber-950/20 dark:border-amber-800/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                            <Clock className="size-4 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span>
                                {subscriptionExpiresAt && daysUntilExpiry !== null && daysUntilExpiry > 0
                                    ? `Your plan ends on ${new Date(subscriptionExpiresAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })} — ${daysUntilExpiry} days left. Renew now so broadcasts and bots keep running.`
                                    : 'Your plan has expired or is due for renewal. Renew now so broadcasts and bots keep running.'}
                            </span>
                        </div>
                        <Button
                            disabled={busy || !checkoutReady || price == null}
                            onClick={() => void checkout({ plan: 'annual' })}
                            size="sm"
                            className="h-9 px-4 text-xs font-semibold bg-[#0d9466] hover:bg-[#0a7a54] text-white rounded-lg shrink-0 cursor-pointer"
                        >
                            {busy ? 'Processing…' : 'Renew annual plan'}
                        </Button>
                    </div>
                )}

                {/* Main 2-Column Row: Plan Card (8 cols) + Dark Wallet Card (4 cols) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                    {/* Plan Card */}
                    <div className="lg:col-span-8 rounded-xl border border-border/80 bg-card p-5 flex flex-col justify-between gap-5 shadow-2xs">
                        <div className="space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                <div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <h2 className="text-base sm:text-lg font-bold text-foreground">
                                            {plans[currentPlan]?.name ?? currentPlan}
                                        </h2>
                                        <span className="inline-flex items-center rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 text-[11px] font-semibold capitalize">
                                            {subscriptionStatus}
                                        </span>
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        {subscriptionExpiresAt
                                            ? `Renews ${new Date(subscriptionExpiresAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })}`
                                            : 'No subscription expiry date'}
                                    </p>
                                </div>

                                <div className="sm:text-right">
                                    <div className="flex items-baseline gap-1 sm:justify-end">
                                        <span className="text-2xl font-bold tabular-nums text-foreground">
                                            {price != null ? money(price) : 'Contact sales'}
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                            / {validity === 365 ? 'year' : `${validity} days`}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3 pt-1">
                                {annual?.features?.map((feature) => (
                                    <div
                                        key={feature}
                                        className="flex items-start gap-2 text-xs text-muted-foreground"
                                    >
                                        <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600 mt-0.5" />
                                        <span>{feature}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {!isExpiringSoon && !isExpired && !isActiveWithLongValidity && (
                            <div className="flex justify-end pt-3 border-t border-border/50">
                                <Button
                                    disabled={busy || !checkoutReady || price == null}
                                    onClick={() => void checkout({ plan: 'annual' })}
                                    size="sm"
                                    className="h-9 px-4 text-xs font-semibold bg-[#0d9466] hover:bg-[#0a7a54] text-white rounded-lg cursor-pointer"
                                >
                                    {busy ? 'Processing…' : 'Activate annual plan'}
                                </Button>
                            </div>
                        )}
                    </div>

                    {/* Dark Wallet Balance Card */}
                    <div className="lg:col-span-4 rounded-xl bg-[#0f172a] text-white p-5 flex flex-col justify-between gap-4 shadow-sm">
                        <div>
                            <p className="text-xs font-medium text-slate-400">Wallet balance</p>
                            <p className="text-3xl font-bold tabular-nums text-amber-400 mt-1">
                                ₹{Number(currentOrg?.wallet_balance ?? 0).toFixed(2)}
                            </p>
                            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                                Pays for each WhatsApp message you send. Kept separate from your plan.
                            </p>
                        </div>

                        <div className="space-y-3">
                            <div className="flex flex-wrap gap-2">
                                {[500, 1000, 2500].map((amt) => (
                                    <Link
                                        key={amt}
                                        href={`/wallet?amount=${amt}`}
                                        className="inline-flex items-center rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700/80 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors"
                                    >
                                        + ₹{amt.toLocaleString('en-IN')}
                                    </Link>
                                ))}
                            </div>

                            <Link
                                href="/wallet"
                                className="flex items-center justify-center w-full h-9 rounded-lg bg-[#0d9466] hover:bg-[#0a7a54] text-white text-xs font-semibold transition-colors shadow-xs"
                            >
                                Add credits
                            </Link>
                        </div>
                    </div>
                </div>

                {/* 3-Column Usage Metrics Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {[
                        {
                            title: 'Messages this month',
                            value: usage.messages ?? 0,
                            percent: Math.min(100, Math.max(4, ((usage.messages ?? 0) / 1000) * 100)),
                        },
                        {
                            title: 'Connected numbers',
                            value: `${usage.channels ?? 0} of ${limits.channels > 0 ? limits.channels : 'Unlimited'}`,
                            percent:
                                limits.channels > 0
                                    ? Math.min(100, Math.max(4, ((usage.channels ?? 0) / limits.channels) * 100))
                                    : 25,
                        },
                        {
                            title: 'Team members',
                            value: usage.seats ?? 0,
                            percent: Math.min(100, Math.max(8, ((usage.seats ?? 0) / 10) * 100)),
                        },
                    ].map((item) => (
                        <div
                            key={item.title}
                            className="rounded-xl border border-border/80 bg-card p-4 shadow-2xs"
                        >
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-medium text-muted-foreground">
                                    {item.title}
                                </span>
                                <span className="text-sm font-bold tabular-nums text-foreground">
                                    {item.value}
                                </span>
                            </div>
                            <div className="h-1 w-full rounded-full bg-muted overflow-hidden mt-3">
                                <div
                                    className="h-full rounded-full bg-[#0d9466]"
                                    style={{ width: `${item.percent}%` }}
                                />
                            </div>
                        </div>
                    ))}
                </div>

                {/* Bottom 2-Column Grid: Billing Details & Invoices */}
                <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
                    <Card className="min-w-0 rounded-xl border-border/80 shadow-2xs">
                        <CardHeader className="p-5 pb-2">
                            <CardTitle className="text-sm font-bold">Billing details</CardTitle>
                            <CardDescription className="text-xs">
                                Printed on your GST invoices.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="p-5 pt-2">
                            <form onSubmit={saveProfile} className="space-y-3.5">
                                <BillingNotice notice={profileNotice} />
                                <div className="grid min-w-0 gap-3 md:grid-cols-2">
                                    <div className="min-w-0 space-y-1.5">
                                        <Label htmlFor="billing-email" className="text-xs font-semibold">
                                            Billing email
                                        </Label>
                                        <Input
                                            id="billing-email"
                                            type="email"
                                            autoComplete="email"
                                            required
                                            maxLength={255}
                                            value={details.billing_email}
                                            onChange={(event) =>
                                                setDetails({
                                                    ...details,
                                                    billing_email: event.target.value,
                                                })
                                            }
                                            placeholder="accounts@yourbusiness.com"
                                            className="h-9 text-xs rounded-lg"
                                        />
                                    </div>
                                    <div className="min-w-0 space-y-1.5">
                                        <Label htmlFor="gstin" className="text-xs font-semibold">
                                            GSTIN (optional)
                                        </Label>
                                        <Input
                                            id="gstin"
                                            maxLength={15}
                                            value={details.gstin}
                                            onChange={(event) =>
                                                setDetails({
                                                    ...details,
                                                    gstin: event.target.value.toUpperCase(),
                                                })
                                            }
                                            placeholder="24AAAAA0000A1Z5"
                                            className="h-9 font-mono text-xs uppercase rounded-lg"
                                        />
                                    </div>
                                    <div className="space-y-1.5 md:col-span-2">
                                        <Label htmlFor="billing-address" className="text-xs font-semibold">
                                            Billing address
                                        </Label>
                                        <Input
                                            id="billing-address"
                                            autoComplete="street-address"
                                            maxLength={1000}
                                            value={details.address}
                                            onChange={(event) =>
                                                setDetails({
                                                    ...details,
                                                    address: event.target.value,
                                                })
                                            }
                                            placeholder="Address, city, state, PIN code"
                                            className="h-9 text-xs rounded-lg"
                                        />
                                    </div>
                                </div>
                                <Button
                                    type="submit"
                                    disabled={saving}
                                    size="sm"
                                    className="h-9 text-xs px-4 font-semibold bg-[#0d9466] hover:bg-[#0a7a54] text-white rounded-lg cursor-pointer"
                                >
                                    {saving ? 'Saving…' : 'Save details'}
                                </Button>
                            </form>
                        </CardContent>
                    </Card>

                    <InvoiceList
                        invoices={invoices}
                        title="Invoices"
                    />
                </div>
            </div>
        </>
    );
}
