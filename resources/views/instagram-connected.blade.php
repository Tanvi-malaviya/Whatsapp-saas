<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{{ !empty($success) ? 'Instagram Connected' : 'Connection Notice' }} | WhatsApp Buddy (WAB)</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            background: #faf5ff;
            color: #0f172a;
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            padding: 20px;
        }
        .card {
            background: #ffffff;
            border-radius: 16px;
            box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.08), 0 8px 10px -6px rgba(0, 0, 0, 0.04);
            border: 1px solid #e2e8f0;
            max-width: 440px;
            width: 100%;
            padding: 28px;
            text-align: center;
        }
        .icon {
            width: 56px;
            height: 56px;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            margin: 0 auto 16px;
            font-size: 26px;
        }
        .icon.success { background: #dcfce7; color: #16a34a; }
        .icon.error { background: #fee2e2; color: #dc2626; }
        h1 { font-size: 18px; font-weight: 700; margin-bottom: 8px; }
        p { font-size: 13px; color: #64748b; line-height: 1.5; margin-bottom: 20px; }
        .btn {
            display: inline-block;
            background: #e1306c;
            color: #ffffff;
            text-decoration: none;
            padding: 10px 20px;
            border-radius: 8px;
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
            border: none;
            transition: background 0.2s;
        }
        .btn:hover { background: #c13584; }
    </style>
</head>
<body>
    <div class="card">
        @if(!empty($success))
            <div class="icon success">✓</div>
            <h1>Instagram Account Connected!</h1>
            <p>{{ $message ?? 'Your Instagram account has been authorized and linked to your workspace successfully.' }}</p>
            <button type="button" class="btn" onclick="finishAndClose()">Return to Dashboard</button>
        @else
            <div class="icon error">✕</div>
            <h1>Connection Failed</h1>
            <p>{{ $error ?? 'Could not complete Instagram connection. Please try again.' }}</p>
            <button type="button" class="btn" onclick="finishAndClose()">Close Window</button>
        @endif
    </div>

    <script>
        function finishAndClose() {
            try {
                if (window.opener && !window.opener.closed) {
                    window.opener.postMessage({
                        type: 'INSTAGRAM_CONNECTED',
                        success: {{ !empty($success) ? 'true' : 'false' }},
                        error: "{{ addslashes($error ?? '') }}"
                    }, window.location.origin);
                    window.opener.location.reload();
                }
            } catch (e) {
                console.error(e);
            }
            window.close();
        }

        // Auto-close after 3 seconds on success
        @if(!empty($success))
            setTimeout(finishAndClose, 2500);
        @endif
    </script>
</body>
</html>
