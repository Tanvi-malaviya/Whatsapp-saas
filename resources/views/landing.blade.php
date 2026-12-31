<!DOCTYPE html>
<html lang="en" class="scroll-smooth">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>{{ config('app.name', 'WhatsApp Buddy') }} (WAB) — Official WhatsApp Business API, CRM &amp; AI Automation</title>
    <meta name="description" content="Scale your business with Official Meta WhatsApp Cloud API. Shared Team Inbox, Bulk Broadcasts, No-Code Bot Flows, AI Agent in Gujarati/Hindi/English, and Lead Pipeline." />
    <script src="https://cdn.tailwindcss.com"></script>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
    <style>
        body { font-family: 'Plus Jakarta Sans', sans-serif; }
        @keyframes floatSlow {
            0%, 100% { transform: translateY(0px) scale(1); }
            50% { transform: translateY(-14px) scale(1.04); }
        }
        @keyframes pulseGlow {
            0%, 100% { box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.35); }
            50% { box-shadow: 0 0 28px 4px rgba(16, 185, 129, 0.25); }
        }
        .animate-float-slow { animation: floatSlow 6s ease-in-out infinite; }
        .animate-pulse-glow { animation: pulseGlow 3s ease-in-out infinite; }
        @keyframes slideInChat {
            from { opacity: 0; transform: translateY(10px) scale(0.98); }
            to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .chat-pop { animation: slideInChat 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        @keyframes circuitFlow {
            0% { stroke-dashoffset: 160; }
            100% { stroke-dashoffset: 0; }
        }
        .circuit-line { stroke-dasharray: 12 18; animation: circuitFlow 4s linear infinite; }
        .reveal { opacity: 0; transform: translateY(24px); transition: opacity 0.7s cubic-bezier(0.16, 1, 0.3, 1), transform 0.7s cubic-bezier(0.16, 1, 0.3, 1); }
        .reveal.visible { opacity: 1; transform: translateY(0); }
    </style>
</head>
<body class="bg-white text-slate-900 antialiased">

    <!-- Navbar -->
    <header class="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div class="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
            <a href="{{ route('home') }}" class="flex items-center gap-2.5">
                <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0d9466] text-white font-extrabold text-base shadow-sm">
                    S
                </div>
                <div>
                    <span class="text-base font-extrabold tracking-tight text-slate-900">WhatsApp Buddy <span class="text-xs font-bold text-emerald-600">(WAB)</span></span>
                    <span class="block text-[10px] font-semibold uppercase tracking-wider text-[#0d9466]">Official Meta Cloud API</span>
                </div>
            </a>

            <nav class="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
                <a href="#interactive-demo" class="hover:text-[#0d9466] transition-colors">Live Preview</a>
                <a href="#features" class="hover:text-[#0d9466] transition-colors">Features</a>
                <a href="#calculator" class="hover:text-[#0d9466] transition-colors">Cost Calculator</a>
                <a href="#pricing" class="hover:text-[#0d9466] transition-colors">Pricing</a>
                <a href="#faq" class="hover:text-[#0d9466] transition-colors">FAQ</a>
            </nav>

            <div class="flex items-center gap-2.5">
                <a href="{{ route('login') }}" class="hidden sm:inline-flex items-center rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors">
                    Login
                </a>
                <a href="{{ route('register') }}" class="inline-flex items-center rounded-lg bg-[#0d9466] hover:bg-[#0a7a54] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors">
                    Start Now →
                </a>
            </div>
        </div>
    </header>

    <!-- Hero Section -->
    <section class="relative overflow-hidden bg-[#060d0b] text-white py-14 sm:py-20">
        <!-- Animated Circuit Background -->
        <svg class="absolute inset-0 h-full w-full opacity-25 pointer-events-none" xmlns="http://www.w3.org/2000/svg">
            <defs>
                <pattern id="circuit-grid" width="120" height="120" patternUnits="userSpaceOnUse">
                    <path d="M 0 60 L 40 60 L 55 45 L 90 45" fill="none" stroke="#10b981" stroke-width="1" stroke-opacity="0.35" />
                    <path d="M 30 120 L 30 85 L 45 70 L 120 70" fill="none" stroke="#10b981" stroke-width="1" stroke-opacity="0.25" class="circuit-line" />
                    <circle cx="90" cy="45" r="2.5" fill="#10b981" fill-opacity="0.6" />
                    <circle cx="45" cy="70" r="2" fill="#34d399" fill-opacity="0.5" />
                </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#circuit-grid)" />
        </svg>
        <div class="absolute -top-24 -right-24 h-96 w-96 rounded-full bg-emerald-500/15 blur-3xl animate-float-slow pointer-events-none"></div>
        <div class="absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-teal-500/10 blur-3xl animate-float-slow pointer-events-none" style="animation-delay: 2.5s;"></div>
        <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative">
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
                <!-- Left Column -->
                <div class="lg:col-span-6 text-left">
                    <span class="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-300">
                        <span class="h-2 w-2 rounded-full bg-emerald-400 animate-pulse"></span>
                        Official WhatsApp Business API + AI Agent
                    </span>

                    <!-- Language Switcher Pills -->
                    <div class="mt-4 inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/80 p-1">
                        <button type="button" onclick="switchHeroLang('gu')" data-hlang="gu" class="hero-lang-btn rounded-lg px-3 py-1 text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 cursor-pointer transition-all">ગુજરાતી</button>
                        <button type="button" onclick="switchHeroLang('hi')" data-hlang="hi" class="hero-lang-btn rounded-lg px-3 py-1 text-xs font-semibold text-slate-400 hover:text-white cursor-pointer transition-all">हिन्दी</button>
                        <button type="button" onclick="switchHeroLang('en')" data-hlang="en" class="hero-lang-btn rounded-lg px-3 py-1 text-xs font-semibold text-slate-400 hover:text-white cursor-pointer transition-all">English</button>
                    </div>

                    <h1 class="mt-5 text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12]">
                        Turn Every WhatsApp Chat Into a <span class="text-[#10b981]">Paying Customer</span>
                    </h1>
                    <p class="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
                        Send bulk broadcasts without getting banned, reply 24×7 with an AI Agent in Gujarati, Hindi &amp; English, and manage every lead in a visual CRM pipeline.
                    </p>

                    <div class="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                        <a href="{{ route('register') }}" class="inline-flex items-center justify-center rounded-xl bg-[#10b981] hover:bg-[#0d9466] px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg animate-pulse-glow transition-all">
                            Get Started at ₹9,999/year →
                        </a>
                        <a href="#interactive-demo" class="inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900/70 hover:bg-slate-800 px-6 py-3.5 text-sm font-semibold text-white transition-all">
                            Explore Interactive Demo ↓
                        </a>
                    </div>

                    <p class="mt-4 text-[11px] text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>✓ Meta Verified</span>
                        <span>•</span>
                        <span>₹500 Free Credits Included</span>
                        <span>•</span>
                        <span>No Credit Card Required</span>
                    </p>

                    <!-- 4 Stat Cards -->
                    <div class="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div class="rounded-xl border border-slate-800/90 bg-slate-900/60 p-3">
                            <p class="text-base font-extrabold text-white">0% Ban</p>
                            <p class="text-[10px] text-slate-400 mt-0.5">Official Meta API</p>
                        </div>
                        <div class="rounded-xl border border-slate-800/90 bg-slate-900/60 p-3">
                            <p class="text-base font-extrabold text-white">24×7 AI Agent</p>
                            <p class="text-[10px] text-slate-400 mt-0.5">Multi-lingual Support</p>
                        </div>
                        <div class="rounded-xl border border-slate-800/90 bg-slate-900/60 p-3">
                            <p class="text-base font-extrabold text-white">₹500 Credit</p>
                            <p class="text-[10px] text-slate-400 mt-0.5">Welcome Message Credit</p>
                        </div>
                        <div class="rounded-xl border border-slate-800/90 bg-slate-900/60 p-3">
                            <p class="text-base font-extrabold text-white">2,000+ Clients</p>
                            <p class="text-[10px] text-slate-400 mt-0.5">Active Businesses</p>
                        </div>
                    </div>
                </div>

                <!-- Right Column: Interactive Mini CRM Dashboard Window -->
                <div class="lg:col-span-6 relative">
                    <div class="rounded-2xl border border-emerald-500/30 bg-[#0b111a]/95 shadow-2xl overflow-hidden backdrop-blur">
                        <!-- Window Top Bar -->
                        <div class="flex items-center justify-between border-b border-slate-800/90 bg-slate-900/80 px-4 py-2.5">
                            <div class="flex items-center gap-1.5">
                                <span class="h-2.5 w-2.5 rounded-full bg-rose-500/80"></span>
                                <span class="h-2.5 w-2.5 rounded-full bg-amber-500/80"></span>
                                <span class="h-2.5 w-2.5 rounded-full bg-emerald-500/80"></span>
                                <span class="ml-2 text-[11px] font-medium text-slate-400">WhatsApp CRM · Live</span>
                            </div>
                            <span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                                <span class="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                                Connected
                            </span>
                        </div>

                        <div class="p-4 sm:p-5 space-y-4">
                            <!-- 3 Mini Live Metrics -->
                            <div class="grid grid-cols-3 gap-2.5">
                                <div class="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
                                    <p class="text-[10px] text-slate-400">Broadcasts</p>
                                    <p class="text-base font-extrabold text-white mt-0.5">98.4%</p>
                                    <p class="text-[10px] text-emerald-400">Delivered</p>
                                </div>
                                <div class="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
                                    <p class="text-[10px] text-slate-400">AI Replies</p>
                                    <p class="text-base font-extrabold text-white mt-0.5">24×7</p>
                                    <p class="text-[10px] text-emerald-400">Instant</p>
                                </div>
                                <div class="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                                    <p class="text-[10px] text-emerald-200">Pipeline</p>
                                    <p class="text-base font-extrabold text-white mt-0.5">₹49,995</p>
                                    <p class="text-[10px] text-emerald-300">5 Deals Won</p>
                                </div>
                            </div>

                            <!-- Live AI Chat Box -->
                            <div class="rounded-xl border border-slate-800 bg-[#0b141a] p-3.5 space-y-2.5 text-xs">
                                <div class="flex items-center justify-between text-[10px] text-slate-400 pb-1 border-b border-slate-800/70">
                                    <span class="font-semibold text-white">AI Agent · Auto-Reply</span>
                                    <span class="text-emerald-400">Online</span>
                                </div>
                                <div id="hero-user-msg" class="ml-auto max-w-[85%] rounded-xl rounded-tr-xs bg-[#005c4b] px-3 py-2 text-white">
                                    નમસ્તે! પ્રોડક્ટની પ્રાઇસ શું છે?
                                </div>
                                <div id="hero-bot-msg" class="max-w-[92%] rounded-xl rounded-tl-xs bg-[#202c33] px-3 py-2.5 text-slate-100 leading-relaxed">
                                    નમસ્તે! WhatsApp Buddy (WAB) માં આપનું સ્વાગત છે. અમારો બિઝનેસ પ્લાન ₹9,999/year થી શરૂ થાય છે. શું આપને Demo જોઈએ?
                                </div>
                                <div class="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                                    <div id="hero-opt-1" class="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-center font-semibold text-emerald-300">✓ બુક ડેમો (Book Demo)</div>
                                    <div id="hero-opt-2" class="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-center font-semibold text-emerald-300">✓ કિંમત વિગતો (Pricing)</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </section>

    <!-- Interactive Feature Explorer -->
    <section id="interactive-demo" class="py-16 sm:py-20 bg-white">
        <div class="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div class="text-center max-w-2xl mx-auto">
                <span class="text-xs font-bold uppercase tracking-wider text-[#0d9466]">Interactive Preview</span>
                <h2 class="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900">See How Your Team Works Faster</h2>
                <p class="mt-2 text-sm text-slate-600">Click any module below to preview how it works inside your CRM.</p>
            </div>

            <div class="mt-8 flex flex-wrap justify-center gap-2" id="demo-tabs">
                <button type="button" onclick="switchDemo('inbox')" data-tab="inbox" class="demo-tab rounded-xl px-4 py-2 text-xs font-semibold bg-[#0d9466] text-white shadow-xs cursor-pointer transition-all">Shared Inbox</button>
                <button type="button" onclick="switchDemo('broadcast')" data-tab="broadcast" class="demo-tab rounded-xl px-4 py-2 text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer transition-all">Bulk Broadcasts</button>
                <button type="button" onclick="switchDemo('ai')" data-tab="ai" class="demo-tab rounded-xl px-4 py-2 text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer transition-all">AI Agent (24×7)</button>
                <button type="button" onclick="switchDemo('pipeline')" data-tab="pipeline" class="demo-tab rounded-xl px-4 py-2 text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer transition-all">Lead Pipeline</button>
            </div>

            <div class="mt-6 rounded-2xl border border-slate-200 bg-[#0b111a] text-white p-6 sm:p-8 shadow-xl">
                <div id="demo-content" class="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                    <div>
                        <span id="demo-badge" class="inline-flex rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">Shared Team Inbox</span>
                        <h3 id="demo-title" class="mt-3 text-xl sm:text-2xl font-bold">Reply Together From One Number</h3>
                        <p id="demo-desc" class="mt-2 text-sm text-slate-300 leading-relaxed">
                            Your entire sales &amp; support team can manage customer chats from one dashboard with live 24h free-reply timers, tags, and instant lead stage updates.
                        </p>
                        <ul id="demo-points" class="mt-4 space-y-2 text-xs text-slate-300">
                            <li>✓ Live 24-hour free reply window countdown</li>
                            <li>✓ Update Lead Stage &amp; Deal Value right beside the chat</li>
                            <li>✓ Auto-syncs with your WhatsApp Business number</li>
                        </ul>
                    </div>
                    <div class="rounded-xl border border-slate-800 bg-slate-900/90 p-4 space-y-3">
                        <div class="flex items-center justify-between border-b border-slate-800 pb-2.5 text-xs">
                            <span class="font-bold text-white" id="demo-card-header">Live Chat Preview</span>
                            <span class="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">Connected</span>
                        </div>
                        <div id="demo-chat-box" class="space-y-2.5 text-xs">
                            <div class="rounded-lg bg-slate-800 p-3 text-slate-200 max-w-[85%]">
                                "Hi, I want details about your Annual Business Plan."
                            </div>
                            <div class="ml-auto rounded-lg bg-[#063b29] p-3 text-white max-w-[85%]">
                                "Hello! Our Annual Business Plan is ₹9,999/year with Official Meta API &amp; AI Agent included."
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </section>

    <!-- Features Section -->
    <section id="features" class="py-16 sm:py-20 bg-slate-50">
        <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div class="mx-auto max-w-2xl text-center">
                <span class="text-xs font-bold uppercase tracking-wider text-[#0d9466]">Everything in One Panel</span>
                <h2 class="mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                    Built for Indian Businesses &amp; Agencies
                </h2>
            </div>

            <div class="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs hover:border-emerald-500/50 transition-all">
                    <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-[#0d9466] font-bold text-lg">💬</div>
                    <h3 class="mt-4 text-base font-bold text-slate-900">Shared Team Inbox</h3>
                    <p class="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">Multiple team members can reply from one WhatsApp number with 24h free reply timers and tags.</p>
                </div>
                <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs hover:border-emerald-500/50 transition-all">
                    <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-[#0d9466] font-bold text-lg">📢</div>
                    <h3 class="mt-4 text-base font-bold text-slate-900">Official Bulk Broadcasts</h3>
                    <p class="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">Send approved Meta templates with images, videos, and PDFs. Failed messages are auto-refunded.</p>
                </div>
                <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs hover:border-emerald-500/50 transition-all">
                    <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-[#0d9466] font-bold text-lg">🤖</div>
                    <h3 class="mt-4 text-base font-bold text-slate-900">AI Agent (PDF Knowledge Base)</h3>
                    <p class="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">Upload your brochure or price list PDF. AI answers 24×7 in Gujarati, Hindi, or English.</p>
                </div>
                <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs hover:border-emerald-500/50 transition-all">
                    <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-[#0d9466] font-bold text-lg">⚡</div>
                    <h3 class="mt-4 text-base font-bold text-slate-900">No-Code Bot Flows</h3>
                    <p class="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">Create numbered menus (1, 2, 3...) and keyword auto-responders in minutes.</p>
                </div>
                <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs hover:border-emerald-500/50 transition-all">
                    <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-[#0d9466] font-bold text-lg">📊</div>
                    <h3 class="mt-4 text-base font-bold text-slate-900">Visual Lead Pipeline &amp; Segments</h3>
                    <p class="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">Drag-and-drop deals from New Lead to Deal Won with ₹ deal values and auto-updating segments.</p>
                </div>
                <div class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs hover:border-emerald-500/50 transition-all">
                    <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-[#0d9466] font-bold text-lg">🛍️</div>
                    <h3 class="mt-4 text-base font-bold text-slate-900">WhatsApp Catalog &amp; Instagram Bot</h3>
                    <p class="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">Sync your Meta Commerce catalog and automate Instagram Comment-to-DM replies.</p>
                </div>
            </div>
        </div>
    </section>

    <!-- Interactive Broadcast Cost Calculator -->
    <section id="calculator" class="py-16 bg-white">
        <div class="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <div class="rounded-3xl border border-slate-200 bg-slate-50 p-6 sm:p-10">
                <div class="text-center">
                    <span class="text-xs font-bold uppercase tracking-wider text-[#0d9466]">Interactive Estimator</span>
                    <h2 class="mt-1 text-2xl font-extrabold text-slate-900">Broadcast Cost Calculator</h2>
                    <p class="mt-1 text-xs sm:text-sm text-slate-600">Slide to estimate your WhatsApp campaign cost in INR.</p>
                </div>

                <div class="mt-8 space-y-5">
                    <div>
                        <div class="flex items-center justify-between text-sm font-bold text-slate-900">
                            <span>Number of Contacts</span>
                            <span id="calc-contacts-label" class="text-[#0d9466] text-lg">1,000 contacts</span>
                        </div>
                        <input id="calc-slider" type="range" min="100" max="10000" step="100" value="1000" class="mt-3 w-full accent-[#0d9466] cursor-pointer" />
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                        <div class="rounded-xl border border-slate-200 bg-white p-4">
                            <p class="text-xs text-slate-500 font-medium">Marketing Broadcast (₹0.88/msg)</p>
                            <p id="calc-marketing" class="text-2xl font-extrabold text-slate-900 mt-1">₹880</p>
                        </div>
                        <div class="rounded-xl border border-slate-200 bg-white p-4">
                            <p class="text-xs text-slate-500 font-medium">Utility Alert (₹0.14/msg)</p>
                            <p id="calc-utility" class="text-2xl font-extrabold text-slate-900 mt-1">₹140</p>
                        </div>
                        <div class="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                            <p class="text-xs text-emerald-800 font-semibold">24h Free Replies</p>
                            <p class="text-2xl font-extrabold text-[#0d9466] mt-1">₹0 (Free)</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </section>

    <!-- Pricing Section -->
    <section id="pricing" class="py-16 sm:py-24 bg-[#0b111a] text-white">
        <div class="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
            <span class="text-xs font-bold uppercase tracking-wider text-[#10b981]">Simple, Transparent Pricing</span>
            <h2 class="mt-2 text-2xl sm:text-4xl font-extrabold">One Complete Plan for Your Business</h2>
            <p class="mt-3 text-sm text-slate-400">No hidden per-agent markups. Messaging credits are kept separate in your wallet.</p>

            <div class="mt-10 rounded-3xl border border-emerald-500/30 bg-slate-900/90 p-8 sm:p-10 text-left shadow-2xl">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-6">
                    <div>
                        <span class="inline-flex items-center rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">Most Popular</span>
                        <h3 class="mt-2 text-2xl font-extrabold text-white">Annual Business Plan</h3>
                        <p class="text-xs text-slate-400 mt-1">Full access to CRM, Broadcasts, Bot Flows, AI Agent &amp; Instagram Bot.</p>
                    </div>
                    <div class="sm:text-right">
                        <span class="text-4xl font-extrabold text-white">₹9,999</span>
                        <span class="text-sm text-slate-400">/ year</span>
                    </div>
                </div>

                <div class="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm text-slate-300">
                    <div class="flex items-center gap-2"><span class="text-[#10b981] font-bold">✓</span> Official Meta Cloud API</div>
                    <div class="flex items-center gap-2"><span class="text-[#10b981] font-bold">✓</span> ₹500 Welcome Messaging Credit</div>
                    <div class="flex items-center gap-2"><span class="text-[#10b981] font-bold">✓</span> AI Chatbot &amp; PDF Knowledge Base</div>
                    <div class="flex items-center gap-2"><span class="text-[#10b981] font-bold">✓</span> Broadcasts up to 2,000+ Contacts</div>
                    <div class="flex items-center gap-2"><span class="text-[#10b981] font-bold">✓</span> Visual Lead Pipeline &amp; Chat Stages</div>
                    <div class="flex items-center gap-2"><span class="text-[#10b981] font-bold">✓</span> Live Delivery &amp; Read Analytics</div>
                    <div class="flex items-center gap-2"><span class="text-[#10b981] font-bold">✓</span> WhatsApp Catalog &amp; Commerce</div>
                    <div class="flex items-center gap-2"><span class="text-[#10b981] font-bold">✓</span> Dedicated Setup Help &amp; Support</div>
                </div>

                <div class="mt-8">
                    <a href="{{ route('register') }}" class="flex w-full items-center justify-center rounded-xl bg-[#10b981] hover:bg-[#0d9466] py-3.5 text-sm font-bold text-slate-950 transition-colors">
                        Activate Annual Business Plan →
                    </a>
                </div>
            </div>
        </div>
    </section>

    <!-- Interactive FAQ -->
    <section id="faq" class="py-16 bg-slate-50">
        <div class="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <h2 class="text-2xl font-extrabold text-center text-slate-900">Frequently Asked Questions</h2>
            <div class="mt-8 space-y-3">
                <div class="rounded-xl border border-slate-200 bg-white overflow-hidden">
                    <button type="button" onclick="toggleFaq(this)" class="w-full flex items-center justify-between p-5 text-left text-sm font-bold text-slate-900 cursor-pointer">
                        <span>Will my WhatsApp number get banned?</span>
                        <span class="faq-icon text-[#0d9466] text-lg">+</span>
                    </button>
                    <div class="faq-body hidden px-5 pb-5 text-xs sm:text-sm text-slate-600">
                        No. We use the Official Meta WhatsApp Cloud API with opt-in controls and Meta-approved templates.
                    </div>
                </div>
                <div class="rounded-xl border border-slate-200 bg-white overflow-hidden">
                    <button type="button" onclick="toggleFaq(this)" class="w-full flex items-center justify-between p-5 text-left text-sm font-bold text-slate-900 cursor-pointer">
                        <span>Does the AI Agent support Gujarati and Hindi?</span>
                        <span class="faq-icon text-[#0d9466] text-lg">+</span>
                    </button>
                    <div class="faq-body hidden px-5 pb-5 text-xs sm:text-sm text-slate-600">
                        Yes! It auto-detects Gujarati, Hindi, and English and replies in the customer's own language using your uploaded PDFs.
                    </div>
                </div>
                <div class="rounded-xl border border-slate-200 bg-white overflow-hidden">
                    <button type="button" onclick="toggleFaq(this)" class="w-full flex items-center justify-between p-5 text-left text-sm font-bold text-slate-900 cursor-pointer">
                        <span>Do failed messages cost wallet credits?</span>
                        <span class="faq-icon text-[#0d9466] text-lg">+</span>
                    </button>
                    <div class="faq-body hidden px-5 pb-5 text-xs sm:text-sm text-slate-600">
                        No. Failed broadcast messages are automatically refunded back to your wallet.
                    </div>
                </div>
            </div>
        </div>
    </section>

    <!-- Footer -->
    <footer class="border-t border-slate-800 bg-[#0b111a] text-slate-300">
        <div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <div class="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
                <div class="space-y-3">
                    <div class="flex items-center gap-2.5">
                        <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-[#10b981] text-slate-950 font-extrabold text-base">
                            S
                        </div>
                        <span class="text-base font-extrabold text-white">WhatsApp Buddy <span class="text-xs font-bold text-emerald-400">(WAB)</span></span>
                    </div>
                    <p class="text-xs text-slate-400 leading-relaxed">
                        Official Meta WhatsApp Cloud API CRM, Bulk Broadcasts, Bot Flows &amp; AI Agent built for Indian businesses.
                    </p>
                </div>

                <div>
                    <h4 class="text-xs font-bold uppercase tracking-wider text-white">Product</h4>
                    <ul class="mt-3 space-y-2 text-xs text-slate-400">
                        <li><a href="#interactive-demo" class="hover:text-[#10b981] transition-colors">Live Preview</a></li>
                        <li><a href="#features" class="hover:text-[#10b981] transition-colors">Features</a></li>
                        <li><a href="#calculator" class="hover:text-[#10b981] transition-colors">Cost Calculator</a></li>
                        <li><a href="#pricing" class="hover:text-[#10b981] transition-colors">Pricing</a></li>
                    </ul>
                </div>

                <div>
                    <h4 class="text-xs font-bold uppercase tracking-wider text-white">Legal &amp; Support</h4>
                    <ul class="mt-3 space-y-2 text-xs text-slate-400">
                        <li><a href="/privacy" class="hover:text-[#10b981] transition-colors">Privacy Policy</a></li>
                        <li><a href="/terms" class="hover:text-[#10b981] transition-colors">Terms of Service</a></li>
                        <li><a href="#faq" class="hover:text-[#10b981] transition-colors">FAQ</a></li>
                    </ul>
                </div>

                <div>
                    <h4 class="text-xs font-bold uppercase tracking-wider text-white">Get Started</h4>
                    <p class="mt-3 text-xs text-slate-400">Ready to automate your WhatsApp sales?</p>
                    <div class="mt-4 flex flex-wrap gap-2">
                        <a href="{{ route('register') }}" class="inline-flex items-center rounded-lg bg-[#10b981] hover:bg-[#0d9466] px-3.5 py-2 text-xs font-bold text-slate-950 transition-colors">
                            Create Account
                        </a>
                        <a href="{{ route('login') }}" class="inline-flex items-center rounded-lg border border-slate-700 hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white transition-colors">
                            Login
                        </a>
                    </div>
                </div>
            </div>

            <div class="mt-10 border-t border-slate-800/80 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
                <p>© {{ date('Y') }} WhatsApp Buddy (WAB). All rights reserved.</p>
                <p>Powered by Official Meta WhatsApp Cloud API</p>
            </div>
        </div>
    </footer>

    <script>
        const heroChats = {
            gu: {
                user: 'નમસ્તે! પ્રોડક્ટની પ્રાઇસ શું છે?',
                bot: 'નમસ્તે! WhatsApp Buddy (WAB) માં આપનું સ્વાગત છે. અમારો બિઝનેસ પ્લાન ₹9,999/year થી શરૂ થાય છે. શું આપને Demo જોઈએ?',
                opt1: '✓ બુક ડેમો (Book Demo)',
                opt2: '✓ કિંમત વિગતો (Pricing)'
            },
            hi: {
                user: 'नमस्ते! प्रोडक्ट की कीमत क्या है?',
                bot: 'नमस्ते! WhatsApp Buddy (WAB) में आपका स्वागत है। हमारा बिजनेस प्लान ₹9,999/year से शुरू होता है। क्या आपको Demo चाहिए?',
                opt1: '✓ डेमो बुक करें (Book Demo)',
                opt2: '✓ प्राइसिंग देखें (Pricing)'
            },
            en: {
                user: 'Hi! What is the price of your plan?',
                bot: 'Hello! Welcome to WhatsApp Buddy (WAB). Our Annual Business Plan starts at ₹9,999/year. Would you like a live demo?',
                opt1: '✓ Book a Live Demo',
                opt2: '✓ View Pricing Details'
            }
        };

        function switchHeroLang(lang) {
            const c = heroChats[lang];
            document.getElementById('hero-user-msg').textContent = c.user;
            document.getElementById('hero-bot-msg').textContent = c.bot;
            document.getElementById('hero-opt-1').textContent = c.opt1;
            document.getElementById('hero-opt-2').textContent = c.opt2;
            document.querySelectorAll('.hero-lang-btn').forEach(btn => {
                if (btn.dataset.hlang === lang) {
                    btn.className = 'hero-lang-btn rounded-lg px-3 py-1 text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 cursor-pointer transition-all';
                } else {
                    btn.className = 'hero-lang-btn rounded-lg px-3 py-1 text-xs font-semibold text-slate-400 hover:text-white cursor-pointer transition-all';
                }
            });
        }

        const demos = {
            inbox: {
                badge: 'Shared Team Inbox',
                title: 'Reply Together From One Number',
                desc: 'Your entire sales & support team can manage customer chats from one dashboard with live 24h free-reply timers, tags, and instant lead stage updates.',
                points: ['✓ Live 24-hour free reply window countdown', '✓ Update Lead Stage & Deal Value right beside the chat', '✓ Auto-syncs with your WhatsApp Business number'],
                header: 'Live Chat Preview',
                msg1: '"Hi, I want details about your Annual Business Plan."',
                msg2: '"Hello! Our Annual Business Plan is ₹9,999/year with Official Meta API & AI Agent included."'
            },
            broadcast: {
                badge: 'Official Bulk Broadcasts',
                title: 'Reach Thousands in One Click',
                desc: 'Send Meta-approved promotional or utility templates with images, videos, and PDFs. Track Sent, Delivered, Read, and Replies in real time.',
                points: ['✓ Automatic wallet refund if a message fails', '✓ Send to smart Segments or CSV lists', '✓ Schedule campaigns for later'],
                header: 'Campaign Analytics',
                msg1: 'Template: "Festival Offer 2026" → Sent to 1,250 opted-in contacts',
                msg2: 'Delivered: 98.4% · Read: 74.2% · Replies: 86 hot leads'
            },
            ai: {
                badge: 'AI Agent (24×7)',
                title: 'Answers in Gujarati, Hindi & English',
                desc: 'Upload your company brochure or price list PDF. The AI Agent answers customer questions 24×7 in their own language.',
                points: ['✓ Works with OpenAI, Anthropic, Google Gemini & Groq', '✓ Reads your uploaded PDFs accurately', '✓ Hands over to your human team when unsure'],
                header: 'AI Sandbox',
                msg1: '"Video shoot no price shu che?"',
                msg2: '"Our 2027 content plan is ₹25,000 for the first trial month (10 videos). Would you like to book a call?"'
            },
            pipeline: {
                badge: 'Visual Lead Pipeline',
                title: 'Never Lose Track of a Deal',
                desc: 'Drag and drop WhatsApp inquiries from New Lead to Qualified, Proposal Sent, and Deal Won with ₹ deal values.',
                points: ['✓ Track total pipeline value in ₹', '✓ Set follow-up reminders & due dates', '✓ Jump directly into any customer chat'],
                header: 'Pipeline Board',
                msg1: 'New Lead: Rajkot Trip Inquiry — ₹45,000',
                msg2: 'Moved to "Proposal Sent" · Follow-up due tomorrow'
            }
        };

        function switchDemo(key) {
            const d = demos[key];
            document.getElementById('demo-badge').textContent = d.badge;
            document.getElementById('demo-title').textContent = d.title;
            document.getElementById('demo-desc').textContent = d.desc;
            document.getElementById('demo-card-header').textContent = d.header;
            document.getElementById('demo-points').innerHTML = d.points.map(p => `<li>${p}</li>`).join('');
            document.getElementById('demo-chat-box').innerHTML = `
                <div class="chat-pop rounded-lg bg-slate-800 p-3 text-slate-200 max-w-[85%]">${d.msg1}</div>
                <div class="chat-pop ml-auto rounded-lg bg-[#063b29] p-3 text-white max-w-[85%]" style="animation-delay: 120ms;">${d.msg2}</div>
            `;
            document.querySelectorAll('.demo-tab').forEach(btn => {
                if (btn.dataset.tab === key) {
                    btn.className = 'demo-tab rounded-xl px-4 py-2 text-xs font-semibold bg-[#0d9466] text-white shadow-xs cursor-pointer transition-all';
                } else {
                    btn.className = 'demo-tab rounded-xl px-4 py-2 text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer transition-all';
                }
            });
        }

        const slider = document.getElementById('calc-slider');
        slider.addEventListener('input', () => {
            const count = parseInt(slider.value, 10);
            document.getElementById('calc-contacts-label').textContent = `${count.toLocaleString('en-IN')} contacts`;
            document.getElementById('calc-marketing').textContent = `₹${Math.round(count * 0.88).toLocaleString('en-IN')}`;
            document.getElementById('calc-utility').textContent = `₹${Math.round(count * 0.14).toLocaleString('en-IN')}`;
        });

        function toggleFaq(btn) {
            const body = btn.nextElementSibling;
            const icon = btn.querySelector('.faq-icon');
            const isHidden = body.classList.contains('hidden');
            body.classList.toggle('hidden');
            icon.textContent = isHidden ? '−' : '+';
        }

        // Scroll-reveal animation for sections & cards (skip hero so it's instant)
        document.querySelectorAll('section:not(:first-of-type), #features .rounded-2xl').forEach((el, idx) => {
            el.classList.add('reveal');
            el.style.transitionDelay = `${Math.min(idx * 45, 220)}ms`;
        });
        document.querySelectorAll('#features .rounded-2xl').forEach((card) => {
            card.classList.add('hover:-translate-y-1.5', 'hover:shadow-xl', 'hover:shadow-emerald-500/10');
        });
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.1 });
        document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
    </script>
</body>
</html>
