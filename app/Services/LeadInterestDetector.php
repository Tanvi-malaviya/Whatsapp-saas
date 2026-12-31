<?php

namespace App\Services;

use App\Modules\Messaging\Models\Conversation;

class LeadInterestDetector
{
    /**
     * Casual greetings and basic acknowledgements that should never mark a lead as Interested.
     */
    private const CASUAL_MESSAGES = [
        'hi', 'hii', 'hiii', 'hello', 'helo', 'hey', 'heyy', 'hlo',
        'ok', 'okay', 'k', 'kk', 'yes', 'no', 'yep', 'nope', 'hmm', 'hm',
        'thanks', 'thank you', 'thankyou', 'thx', 'ty', 'welcome',
        'gm', 'gn', 'good morning', 'good afternoon', 'good evening', 'good night',
        'bye', 'goodbye', 'see you', 'nice', 'great', 'cool', 'done', 'test',
    ];

    /**
     * Topic patterns ordered from most specific to general buying intent.
     *
     * @var array<string, string[]>
     */
    private const TOPIC_PATTERNS = [
        'Pricing & Plans' => [
            'price', 'pricing', 'cost', 'rate', 'rates', 'charge', 'charges', 'fee', 'fees',
            'quote', 'quotation', 'budget', 'package', 'packages', 'plan', 'plans',
            'subscription', 'discount', 'offer', 'kitna', 'kitne', 'ketla', 'bhav',
        ],
        'Product Demo / Trial' => [
            'demo', 'trial', 'free trial', 'sample', 'walkthrough', 'meeting', 'appointment',
        ],
        'Order / Purchase' => [
            'buy', 'purchase', 'order', 'book', 'booking', 'subscribe', 'sign up', 'signup',
            'register', 'want to start', 'how to start', 'how to join', 'need this', 'want this',
            'lena hai', 'kharidna', 'joiye', 'chahiye',
        ],
        'Service / Product Details' => [
            'brochure', 'catalog', 'catalogue', 'details', 'send details', 'share details',
            'features', 'setup', 'integrate', 'integration', 'service details', 'karwana',
        ],
        'Callback / Sales Inquiry' => [
            'interested', 'call me', 'callback', 'call back', 'contact me', 'talk to sales',
            'connect me', 'speak with team', 'talk to team',
        ],
    ];

    /**
     * Detect genuine service/buying interest and move New leads to Interested.
     *
     * @return array{topic: string, trigger_text: string, detected_at: string}|null
     */
    public function evaluate(Conversation $conversation, string $text, ?string $flowOptionLabel = null): ?array
    {
        $clean = trim($text);
        if ($clean === '' && ! $flowOptionLabel) {
            return null;
        }

        $normalized = mb_strtolower(preg_replace('/[^\p{L}\p{N}\s]+/u', ' ', $clean) ?? '');
        $normalized = trim(preg_replace('/\s+/', ' ', $normalized) ?? '');

        if ($flowOptionLabel === null && ($normalized === '' || in_array($normalized, self::CASUAL_MESSAGES, true))) {
            return null;
        }

        $topic = $this->matchTopic($normalized);

        if ($topic === null && $flowOptionLabel !== null) {
            $optNorm = mb_strtolower(trim($flowOptionLabel));
            $topic = $this->matchTopic($optNorm);
            if ($topic === null && ! in_array($optNorm, ['back', 'main menu', 'menu', 'cancel', 'exit'], true)) {
                $topic = 'Selected: ' . mb_substr(trim($flowOptionLabel), 0, 60);
            }
        }

        if ($topic === null) {
            return null;
        }

        $triggerSource = $flowOptionLabel
            ? "{$flowOptionLabel} (\"{$clean}\")"
            : $clean;

        $interestData = [
            'topic' => $topic,
            'trigger_text' => mb_substr($triggerSource, 0, 220),
            'detected_at' => now()->timezone('Asia/Kolkata')->format('d M Y, h:i A'),
        ];

        $botState = $conversation->bot_state ?? [];
        $botState['interest'] = $interestData;

        $updates = ['bot_state' => $botState];
        if (empty($conversation->pipeline_stage) || $conversation->pipeline_stage === 'New') {
            $updates['pipeline_stage'] = 'Interested';
            if (empty($conversation->label) || $conversation->label === 'Prospect') {
                $updates['label'] = 'Interested';
            }
        }

        $conversation->update($updates);

        return $interestData;
    }

    private function matchTopic(string $normalizedText): ?string
    {
        if ($normalizedText === '') {
            return null;
        }

        foreach (self::TOPIC_PATTERNS as $topic => $keywords) {
            foreach ($keywords as $kw) {
                $pattern = '/\b' . preg_quote($kw, '/') . '\b/u';
                if (preg_match($pattern, $normalizedText) === 1) {
                    return $topic;
                }
            }
        }

        return null;
    }
}
