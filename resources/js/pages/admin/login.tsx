import { Head, Link } from '@inertiajs/react';
import { Lock, ShieldCheck } from 'lucide-react';
import AppLogoIcon from '@/components/app-logo-icon';
import {
    LoginStatus,
    LoginThemeToggle,
} from '@/components/auth/login-elements';
import { PanelLoginForm } from '@/components/auth/panel-login-form';

export default function AdminLogin({ status }: { status?: string }) {
    return (
        <>
            <Head title="Super Admin Portal | WhatsApp Buddy (WAB)" />
            <div className="fixed inset-0 w-screen h-screen overflow-hidden flex flex-col items-center justify-center p-4 bg-slate-50/70 dark:bg-[#070b14] text-foreground select-none">
                {/* Background dot matrix pattern for modern cybersecurity SaaS feel */}
                <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(#10b981_1px,transparent_1px)] [background-size:24px_24px] opacity-[0.08] dark:opacity-[0.14]" />

                {/* Ambient glowing background accents */}
                <div className="pointer-events-none absolute -top-40 -left-40 size-[480px] rounded-full bg-emerald-500/10 blur-[130px]" />
                <div className="pointer-events-none absolute -bottom-40 -right-40 size-[480px] rounded-full bg-teal-500/10 blur-[130px]" />

                {/* Top-right theme toggle */}
                <div className="absolute top-4 right-4 sm:top-5 sm:right-6 z-20">
                    <LoginThemeToggle />
                </div>

                {/* Centered Master Card Container */}
                <div className="w-full max-w-[420px] relative z-10 flex flex-col items-center">
                    {/* The Pop-up Card */}
                    <div className="w-full relative rounded-3xl border border-border/80 bg-card/95 dark:bg-card/90 backdrop-blur-xl p-6 sm:p-7 shadow-2xl shadow-slate-900/10 dark:shadow-black/60 overflow-hidden">
                        {/* Top Accent Gradient Line */}
                        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600" />

                        {/* Card Header: Brand Logo & Title */}
                        <div className="flex flex-col items-center text-center pb-4 mb-4 border-b border-border/60">
                            <Link href="/" className="group flex items-center gap-2.5 transition-transform hover:scale-[1.02] mb-3">
                                <div className="flex size-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-md shadow-emerald-600/25 border border-emerald-400/25">
                                    <AppLogoIcon className="size-5.5 text-white" />
                                </div>
                                <div className="flex flex-col text-left leading-tight">
                                    <div className="flex items-center gap-1.5">
                                        <span className="text-base font-bold tracking-tight text-foreground">
                                            WhatsApp Buddy
                                        </span>
                                        <span className="text-[9px] font-bold tracking-wider uppercase px-1.5 py-0.2 rounded-sm bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                                            WAB
                                        </span>
                                    </div>
                                    <span className="text-[10px] text-muted-foreground font-medium">
                                        WhatsApp Cloud API Suite
                                    </span>
                                </div>
                            </Link>

                            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold tracking-wider uppercase border border-emerald-500/20 mb-1.5">
                                <ShieldCheck className="size-3" />
                                Super Admin Portal
                                <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse ml-0.5" />
                            </div>

                            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                                Master Admin Sign In
                            </h1>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                Enter your administrator credentials to access platform controls.
                            </p>
                        </div>

                        <LoginStatus status={status} />

                        <PanelLoginForm panel="admin" />

                        {/* Security Footer Callout inside card */}
                        <div className="mt-4 pt-3 border-t border-border/50 flex items-center justify-between text-[11px] text-muted-foreground">
                            <span className="flex items-center gap-1.5">
                                <Lock className="size-3 text-emerald-600 dark:text-emerald-400" />
                                256-Bit SSL Encrypted
                            </span>
                            <span className="flex items-center gap-1.5 font-medium">
                                <span className="size-1.5 rounded-full bg-emerald-500" />
                                Meta v22.0 Cloud
                            </span>
                        </div>
                    </div>

                    {/* Centered Footer below Card */}
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                        <span className="text-[11px]">© {new Date().getFullYear()} WhatsApp Buddy (WAB)</span>
                        <span className="text-[11px]">•</span>
                        <Link href="/privacy" className="text-[11px] hover:text-foreground transition-colors">Privacy</Link>
                        <span className="text-[11px]">•</span>
                        <Link href="/terms" className="text-[11px] hover:text-foreground transition-colors">Terms</Link>
                    </div>
                </div>
            </div>
        </>
    );
}
