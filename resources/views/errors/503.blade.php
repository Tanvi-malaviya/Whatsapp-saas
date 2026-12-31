<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Updating Things for You · Maintenance Mode</title>
    <style>
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 24px;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
            background: radial-gradient(circle at 20% 20%, rgba(16, 185, 129, 0.14), transparent 45%),
                        radial-gradient(circle at 80% 80%, rgba(59, 130, 246, 0.12), transparent 45%),
                        #090d16;
            color: #f8fafc;
            overflow: hidden;
        }
        .card {
            position: relative;
            width: 100%;
            max-width: 480px;
            background: rgba(17, 24, 39, 0.78);
            backdrop-filter: blur(16px);
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: 24px;
            padding: 40px 32px;
            text-align: center;
            box-shadow: 0 25px 60px rgba(0, 0, 0, 0.45);
        }
        .icon-wrap {
            position: relative;
            width: 120px;
            height: 120px;
            margin: 0 auto 20px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 26px;
            background: rgba(16, 185, 129, 0.12);
            border: 1px solid rgba(16, 185, 129, 0.3);
        }
        #lottie-maintenance {
            width: 96px;
            height: 96px;
            display: flex;
            align-items: center;
            justify-content: center;
        }
        .pulse-ring {
            position: absolute;
            inset: -8px;
            border-radius: 30px;
            border: 2px solid rgba(16, 185, 129, 0.3);
            animation: pulse 2.2s ease-out infinite;
        }
        .gear {
            width: 42px;
            height: 42px;
            color: #34d399;
            animation: spin 7s linear infinite;
        }
        .badge {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 6px 14px;
            border-radius: 999px;
            background: rgba(16, 185, 129, 0.12);
            border: 1px solid rgba(16, 185, 129, 0.28);
            color: #6ee7b7;
            font-size: 12px;
            font-weight: 600;
            letter-spacing: 0.03em;
            margin-bottom: 16px;
        }
        .dot {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: #34d399;
            animation: blink 1.4s ease-in-out infinite;
        }
        h1 {
            font-size: 24px;
            font-weight: 700;
            line-height: 1.3;
            margin-bottom: 10px;
            color: #ffffff;
        }
        p {
            font-size: 14px;
            line-height: 1.6;
            color: #94a3b8;
            margin-bottom: 24px;
        }
        .progress-track {
            width: 100%;
            height: 6px;
            border-radius: 999px;
            background: rgba(255, 255, 255, 0.08);
            overflow: hidden;
            margin-bottom: 24px;
        }
        .progress-bar {
            width: 45%;
            height: 100%;
            border-radius: 999px;
            background: linear-gradient(90deg, #10b981, #34d399, #3b82f6);
            animation: slide 1.8s ease-in-out infinite;
        }
        .btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            padding: 10px 20px;
            border-radius: 12px;
            border: 1px solid rgba(255, 255, 255, 0.14);
            background: rgba(255, 255, 255, 0.06);
            color: #f8fafc;
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
            transition: background 0.2s, transform 0.15s;
        }
        .btn:hover { background: rgba(255, 255, 255, 0.12); transform: translateY(-1px); }
        .sub {
            margin-top: 14px;
            font-size: 12px;
            color: #64748b;
        }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes float { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-6px); } }
        @keyframes pulse {
            0% { transform: scale(0.96); opacity: 0.7; }
            70% { transform: scale(1.12); opacity: 0; }
            100% { transform: scale(1.12); opacity: 0; }
        }
        @keyframes blink { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
        @keyframes slide {
            0% { transform: translateX(-110%); }
            100% { transform: translateX(240%); }
        }
    </style>
</head>
<body>
    <div class="card">
        <div class="icon-wrap">
            <div class="pulse-ring"></div>
            <div id="lottie-maintenance">
                <svg id="fallback-gear" class="gear" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
                </svg>
            </div>
        </div>

        <div class="badge">
            <span class="dot"></span>
            Maintenance Mode · Quick Update
        </div>

        <h1>We're updating something for you</h1>
        <p>
            We're rolling out improvements to make your WhatsApp messaging &amp; automation even faster.
            Your data and active chats are completely safe—we'll be right back in a moment.
        </p>

        <div class="progress-track">
            <div class="progress-bar"></div>
        </div>

        <button type="button" class="btn" onclick="window.location.reload()">
            Check Again
        </button>
        <div class="sub">Automatically refreshing in 15 seconds…</div>
    </div>

    <script src="https://cdnjs.cloudflare.com/ajax/libs/lottie-web/5.12.2/lottie.min.js" crossorigin="anonymous" referrerpolicy="no-referrer"></script>
    <script>
        (function () {
            if (window.lottie) {
                var container = document.getElementById('lottie-maintenance');
                var fallback = document.getElementById('fallback-gear');
                var animationData = {
                    v: "5.7.4",
                    fr: 30,
                    ip: 0,
                    op: 90,
                    w: 120,
                    h: 120,
                    nm: "UpdatingPulse",
                    ddd: 0,
                    assets: [],
                    layers: [
                        {
                            ddd: 0, ind: 1, ty: 4, nm: "OuterRing", sr: 1,
                            ks: {
                                o: { a: 1, k: [{ t: 0, s: [90] }, { t: 45, s: [25] }, { t: 90, s: [90] }] },
                                r: { a: 1, k: [{ t: 0, s: [0] }, { t: 90, s: [360] }] },
                                p: { a: 0, k: [60, 60, 0] },
                                a: { a: 0, k: [0, 0, 0] },
                                s: { a: 1, k: [{ t: 0, s: [90, 90, 100] }, { t: 45, s: [108, 108, 100] }, { t: 90, s: [90, 90, 100] }] }
                            },
                            shapes: [{
                                ty: "gr",
                                it: [
                                    { ty: "el", p: { a: 0, k: [0, 0] }, s: { a: 0, k: [84, 84] } },
                                    { ty: "st", c: { a: 0, k: [0.204, 0.827, 0.6, 1] }, w: { a: 0, k: 4 }, lc: 2, d: [{ n: "d", nm: "dash", v: { a: 0, k: 18 } }, { n: "g", nm: "gap", v: { a: 0, k: 12 } }] },
                                    { ty: "tr", p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } }
                                ]
                            }],
                            ip: 0, op: 90, st: 0
                        },
                        {
                            ddd: 0, ind: 2, ty: 4, nm: "InnerSpinner", sr: 1,
                            ks: {
                                o: { a: 0, k: 100 },
                                r: { a: 1, k: [{ t: 0, s: [360] }, { t: 90, s: [0] }] },
                                p: { a: 0, k: [60, 60, 0] },
                                a: { a: 0, k: [0, 0, 0] },
                                s: { a: 0, k: [100, 100, 100] }
                            },
                            shapes: [{
                                ty: "gr",
                                it: [
                                    { ty: "rc", p: { a: 0, k: [0, 0] }, s: { a: 0, k: [36, 36] }, r: { a: 0, k: 10 } },
                                    { ty: "st", c: { a: 0, k: [0.376, 0.647, 0.98, 1] }, w: { a: 0, k: 4 } },
                                    { ty: "fl", c: { a: 0, k: [0.063, 0.725, 0.506, 0.25] } },
                                    { ty: "tr", p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } }
                                ]
                            }],
                            ip: 0, op: 90, st: 0
                        }
                    ]
                };
                if (fallback) fallback.style.display = 'none';
                window.lottie.loadAnimation({
                    container: container,
                    renderer: 'svg',
                    loop: true,
                    autoplay: true,
                    animationData: animationData
                });
            }
        })();
        setTimeout(function () { window.location.reload(); }, 15000);
    </script>
</body>
</html>
