<?php

namespace App\Services;

use App\Models\KnowledgeDocument;
use App\Models\PlatformSetting;
use App\Modules\Foundation\Models\Organization;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;

class AiAgentService
{
    public function defaultKey(): ?string
    {
        return PlatformSetting::read('openai_api_key', config('release.ai.api_key'));
    }

    /**
     * @return array{verified: bool, message: string}
     */
    public function verifyKey(string $provider, ?string $apiKey, ?string $model = null): array
    {
        $token = $apiKey ?: ($provider === 'openai' ? $this->defaultKey() : null);
        $providerLabel = match ($provider) {
            'anthropic' => 'Anthropic Claude',
            'gemini' => 'Google Gemini',
            'groq' => 'Groq',
            default => 'OpenAI',
        };

        if (! $token) {
            return [
                'verified' => false,
                'message' => "No {$providerLabel} API key provided.",
            ];
        }

        try {
            if ($provider === 'anthropic') {
                $resp = Http::withHeaders([
                    'x-api-key' => $token,
                    'anthropic-version' => '2023-06-01',
                    'content-type' => 'application/json',
                ])->timeout(12)->post('https://api.anthropic.com/v1/messages', [
                    'model' => $this->normalizeModel('anthropic', $model),
                    'max_tokens' => 1,
                    'messages' => [['role' => 'user', 'content' => 'hi']],
                ]);
            } elseif ($provider === 'gemini') {
                $resp = Http::timeout(12)->get(
                    'https://generativelanguage.googleapis.com/v1beta/models?key=' . urlencode($token)
                );
            } elseif ($provider === 'groq') {
                $resp = Http::withToken($token)->timeout(12)->get('https://api.groq.com/openai/v1/models');
            } else {
                $resp = Http::withToken($token)->timeout(12)->get('https://api.openai.com/v1/models');
            }

            if (! $resp->successful()) {
                $err = $resp->json('error.message') ?? "{$providerLabel} rejected the API key (HTTP {$resp->status()}).";
                return ['verified' => false, 'message' => "{$providerLabel} Error: {$err}"];
            }

            return ['verified' => true, 'message' => "{$providerLabel} API key verified and working."];
        } catch (ConnectionException $e) {
            return ['verified' => false, 'message' => "Could not reach {$providerLabel} to verify key."];
        } catch (\Throwable $e) {
            return ['verified' => false, 'message' => $e->getMessage()];
        }
    }

    public function normalizeModel(string $provider, ?string $model): string
    {
        $m = trim((string) $model);

        return match ($provider) {
            'anthropic' => match ($m) {
                '', 'claude-sonnet-4-20250514', 'claude-3-7-sonnet-20250219', 'claude-3-5-sonnet-20241022' => 'claude-sonnet-5-6',
                'claude-3-5-haiku-20241022' => 'claude-haiku-5-5',
                default => $m,
            },
            'gemini' => match ($m) {
                '', 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.5-flash-lite' => 'gemini-3.8-flash',
                'gemini-1.5-pro', 'gemini-2.5-pro' => 'gemini-3.1-pro-preview',
                default => $m,
            },
            'groq' => $m !== '' ? $m : 'llama-3.3-70b-versatile',
            default => match ($m) {
                '', 'gpt-4o', 'gpt-4o-mini', 'gpt-4.1', 'gpt-4.1-mini', 'gpt-4.1-nano' => 'gpt-6.2-sol',
                default => $m,
            },
        };
    }

    public function request(
        string $model,
        array $input,
        string $instructions,
        float $temperature = 0.4,
        string $provider = 'openai',
        ?string $apiKey = null
    ): string {
        $model = $this->normalizeModel($provider, $model);
        $token = $apiKey ?: ($provider === 'openai' ? $this->defaultKey() : null);

        $providerLabel = match ($provider) {
            'anthropic' => 'Anthropic Claude',
            'gemini' => 'Google Gemini',
            'groq' => 'Groq',
            default => 'OpenAI',
        };

        if (! $token) {
            throw ValidationException::withMessages([
                'ai' => "Please enter your {$providerLabel} API Key in WhatsApp AI Agent settings.",
            ]);
        }

        try {
            return match ($provider) {
                'anthropic' => $this->requestAnthropic($model, $input, $instructions, $temperature, $token),
                'gemini' => $this->requestGemini($model, $input, $instructions, $temperature, $token),
                'groq' => $this->requestOpenAiCompatible('https://api.groq.com/openai/v1/chat/completions', 'Groq', $model ?: 'llama-3.3-70b-versatile', $input, $instructions, $temperature, $token),
                default => $this->requestOpenAiCompatible('https://api.openai.com/v1/chat/completions', 'OpenAI', $model ?: 'gpt-6.2-sol', $input, $instructions, $temperature, $token),
            };
        } catch (ConnectionException $e) {
            throw ValidationException::withMessages([
                'ai' => "Could not reach {$providerLabel} API. Please check your network connection and try again.",
            ]);
        }
    }

    private function requestOpenAiCompatible(
        string $endpoint,
        string $label,
        string $model,
        array $input,
        string $instructions,
        float $temperature,
        string $token
    ): string {
        $messages = [['role' => 'system', 'content' => $instructions]];
        foreach ($input as $msg) {
            $messages[] = [
                'role' => $msg['role'] ?? 'user',
                'content' => is_string($msg['content'] ?? '') ? $msg['content'] : json_encode($msg['content']),
            ];
        }

        $response = Http::withToken($token)->timeout(45)->post($endpoint, [
            'model' => $model,
            'messages' => $messages,
            'temperature' => $temperature,
            'max_tokens' => 1200,
        ]);

        if (! $response->successful()) {
            $err = $response->json('error.message') ?? "{$label} service error";
            throw ValidationException::withMessages(['ai' => "{$label} Error: " . $err]);
        }

        $reply = $response->json('choices.0.message.content');
        if (! trim((string) $reply)) {
            throw ValidationException::withMessages(['ai' => "{$label} returned an empty response."]);
        }

        return trim($reply);
    }

    private function requestAnthropic(string $model, array $input, string $instructions, float $temperature, string $token): string
    {
        $messages = [];
        foreach ($input as $msg) {
            $role = in_array($msg['role'] ?? '', ['assistant', 'ai']) ? 'assistant' : 'user';
            $content = trim(is_string($msg['content'] ?? '') ? $msg['content'] : json_encode($msg['content']));
            if ($content === '') {
                continue;
            }
            $lastIdx = count($messages) - 1;
            if ($lastIdx >= 0 && $messages[$lastIdx]['role'] === $role) {
                if ($messages[$lastIdx]['content'] !== $content) {
                    $messages[$lastIdx]['content'] .= "\n" . $content;
                }
            } else {
                $messages[] = [
                    'role' => $role,
                    'content' => $content,
                ];
            }
        }
        if (! empty($messages) && $messages[0]['role'] !== 'user') {
            array_shift($messages);
        }

        $payload = [
            'model' => $model ?: 'claude-sonnet-5-6',
            'system' => $instructions,
            'messages' => $messages,
            'max_tokens' => 1200,
        ];

        $modelId = $payload['model'];
        if (str_starts_with($modelId, 'claude-3-')) {
            $payload['temperature'] = $temperature;
        }

        $response = Http::withHeaders([
            'x-api-key' => $token,
            'anthropic-version' => '2023-06-01',
            'content-type' => 'application/json',
        ])->timeout(45)->post('https://api.anthropic.com/v1/messages', $payload);

        if (! $response->successful()) {
            $err = $response->json('error.message') ?? 'Anthropic Claude service error';
            throw ValidationException::withMessages(['ai' => 'Claude Error: ' . $err]);
        }

        $reply = collect($response->json('content', []))
            ->filter(fn ($block) => ($block['type'] ?? '') === 'text' && trim((string) ($block['text'] ?? '')) !== '')
            ->pluck('text')
            ->implode("\n");

        if (trim($reply) === '') {
            \Illuminate\Support\Facades\Log::warning('Anthropic returned no text content.', [
                'model' => $modelId,
                'stop_reason' => $response->json('stop_reason'),
                'content_types' => collect($response->json('content', []))->pluck('type')->all(),
            ]);
            throw ValidationException::withMessages(['ai' => 'Claude returned an empty response.']);
        }

        return trim($reply);
    }

    private function requestGemini(string $model, array $input, string $instructions, float $temperature, string $token): string
    {
        $modelId = $model ?: 'gemini-3.8-flash';
        $contents = [];
        foreach ($input as $msg) {
            $role = in_array($msg['role'] ?? '', ['assistant', 'ai', 'model']) ? 'model' : 'user';
            $text = is_string($msg['content'] ?? '') ? $msg['content'] : json_encode($msg['content']);
            $contents[] = [
                'role' => $role,
                'parts' => [['text' => $text]],
            ];
        }

        $response = Http::timeout(45)->post(
            "https://generativelanguage.googleapis.com/v1beta/models/{$modelId}:generateContent?key=" . urlencode($token),
            [
                'systemInstruction' => [
                    'parts' => [['text' => $instructions]],
                ],
                'contents' => $contents,
                'generationConfig' => [
                    'temperature' => $temperature,
                    'maxOutputTokens' => 1200,
                ],
            ]
        );

        if (! $response->successful()) {
            $err = $response->json('error.message') ?? 'Google Gemini service error';
            throw ValidationException::withMessages(['ai' => 'Gemini Error: ' . $err]);
        }

        $reply = $response->json('candidates.0.content.parts.0.text');
        if (! trim((string) $reply)) {
            throw ValidationException::withMessages(['ai' => 'Gemini returned an empty response.']);
        }

        return trim($reply);
    }

    /**
     * Extract text from an uploaded PDF via the configured AI provider when pdftotext is unavailable.
     */
    public function extractPdfText(string $mimeType, string $base64Content, string $provider = 'openai', ?string $apiKey = null, ?string $model = null): string
    {
        $model = $this->normalizeModel($provider, $model);
        $token = $apiKey ?: ($provider === 'openai' ? $this->defaultKey() : null);
        if (! $token) {
            throw ValidationException::withMessages([
                'files' => 'Please save your AI API Key (OpenAI, Claude, or Gemini) first so PDF documents can be indexed.',
            ]);
        }

        if ($provider === 'anthropic') {
            $response = Http::withHeaders([
                'x-api-key' => $token,
                'anthropic-version' => '2023-06-01',
                'content-type' => 'application/json',
            ])->timeout(60)->post('https://api.anthropic.com/v1/messages', [
                'model' => $model ?: 'claude-sonnet-5-6',
                'max_tokens' => 4096,
                'messages' => [[
                    'role' => 'user',
                    'content' => [
                        [
                            'type' => 'document',
                            'source' => [
                                'type' => 'base64',
                                'media_type' => $mimeType,
                                'data' => $base64Content,
                            ],
                        ],
                        ['type' => 'text', 'text' => 'Extract all text content from this document faithfully as plain text.'],
                    ],
                ]],
            ]);
            if (! $response->successful()) {
                throw ValidationException::withMessages(['files' => 'Claude PDF extraction failed: ' . ($response->json('error.message') ?? 'Unknown error')]);
            }
            return trim((string) $response->json('content.0.text'));
        }

        if ($provider === 'gemini') {
            $modelId = $model ?: 'gemini-3.8-flash';
            $response = Http::timeout(60)->post(
                "https://generativelanguage.googleapis.com/v1beta/models/{$modelId}:generateContent?key=" . urlencode($token),
                [
                    'contents' => [[
                        'role' => 'user',
                        'parts' => [
                            ['inlineData' => ['mimeType' => $mimeType, 'data' => $base64Content]],
                            ['text' => 'Extract all text content from this document faithfully as plain text.'],
                        ],
                    ]],
                ]
            );
            if (! $response->successful()) {
                throw ValidationException::withMessages(['files' => 'Gemini PDF extraction failed: ' . ($response->json('error.message') ?? 'Unknown error')]);
            }
            return trim((string) $response->json('candidates.0.content.parts.0.text'));
        }

        // OpenAI chat/responses fallback
        $response = Http::withToken($token)->timeout(60)->post('https://api.openai.com/v1/responses', [
            'model' => $model ?: 'gpt-6.2-sol',
            'input' => [[
                'role' => 'user',
                'content' => [
                    ['type' => 'input_text', 'text' => 'Extract all text content from this document faithfully as plain text.'],
                    ['type' => 'input_file', 'filename' => 'document.pdf', 'file_data' => "data:{$mimeType};base64,{$base64Content}"],
                ],
            ]],
        ]);
        if (! $response->successful()) {
            throw ValidationException::withMessages(['files' => 'OpenAI PDF extraction failed: ' . ($response->json('error.message') ?? 'Unknown error')]);
        }

        return trim((string) ($response->json('output.0.content.0.text') ?? $response->json('output_text') ?? ''));
    }

    public function answer(Organization $org, string $question, array $history = [], ?string $channelId = null): string
    {
        $channelSettings = ($channelId !== null && $channelId !== '') ? ($org->metadata['ai_agent_channels'][$channelId] ?? null) : null;
        $settings = $channelSettings ?? (empty($org->metadata['ai_agent_channels']) ? ($org->metadata['ai_agent'] ?? []) : []);
        $provider = $settings['provider'] ?? 'openai';
        $customerKey = $settings['api_key'] ?? null;
        $model = $this->normalizeModel($provider, $settings['model'] ?? null);

        $words = preg_split('/\W+/u', mb_strtolower($question), -1, PREG_SPLIT_NO_EMPTY);
        $documents = KnowledgeDocument::where('organization_id', $org->id)->get()->map(function ($doc) use ($words) {
            $chunks = mb_str_split($doc->content, 3000);
            return collect($chunks)->map(fn ($chunk, $idx) => [
                'text' => $doc->name . " (Part " . ($idx + 1) . "):\n" . $chunk,
                'score' => collect($words)->sum(fn ($w) => mb_strlen($w) > 2 ? substr_count(mb_strtolower($chunk), $w) : 0) + ($idx === 0 ? 0.1 : 0),
            ])->all();
        })->flatten(1)->sortByDesc('score')->take(6)->pluck('text')->implode("\n\n");

        $instructions = ($settings['system_prompt'] ?? 'Help customers using the business knowledge provided.')
            . "\n\nSTRICT KNOWLEDGE & OUT-OF-BOUNDS RULES:"
            . "\n1. Respond in " . ($settings['language'] ?? 'the customer’s language') . "."
            . "\n2. Search the Reference Documents below first. If the customer's question is covered in the documents, answer accurately and clearly from them."
            . "\n3. If the question is OUT OF BOUNDS or the answer is NOT in the Reference Documents, do NOT invent prices, policies, or facts—politely state that you don't have that specific detail in the company documents and offer to connect them with a human team member."
            . "\n\nBusiness Name: " . $org->name
            . "\n\nReference Documents:\n" . ($documents ?: 'No documents uploaded yet.');

        $input = collect(array_slice($history, -8))->map(fn ($m) => [
            'role' => ($m['sender'] ?? '') === 'ai' ? 'assistant' : 'user',
            'content' => mb_substr($m['text'] ?? '', 0, 3000),
        ])->all();
        $input[] = ['role' => 'user', 'content' => $question];

        return $this->request(
            $model,
            $input,
            $instructions,
            (float) ($settings['temperature'] ?? 0.4),
            $provider,
            $customerKey
        );
    }
}
