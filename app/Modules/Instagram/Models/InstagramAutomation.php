<?php

namespace App\Modules\Instagram\Models;

use App\Modules\Foundation\Models\Organization;
use App\Shared\Traits\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InstagramAutomation extends Model
{
    use HasFactory, HasUuids, BelongsToTenant;

    protected $table = 'ig_automations';

    protected $fillable = [
        'organization_id',
        'ig_account_id',
        'name',
        'trigger_type', // 'comment_to_dm', 'dm_keyword', 'all_comments'
        'keywords', // array of keywords e.g. ["price", "cost", "dm"]
        'match_type', // 'contains', 'exact'
        'post_id', // null for all posts/reels or specific post id
        'public_reply_text', // "Check your DMs! 📩"
        'private_reply_text', // "Hello! Here are the details..."
        'quick_replies', // array of options
        'ai_fallback_enabled',
        'human_handoff_enabled',
        'is_active',
        'metadata',
    ];

    protected $casts = [
        'keywords' => 'array',
        'quick_replies' => 'array',
        'ai_fallback_enabled' => 'boolean',
        'human_handoff_enabled' => 'boolean',
        'is_active' => 'boolean',
        'metadata' => 'array',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function instagramAccount(): BelongsTo
    {
        return $this->belongsTo(InstagramAccount::class, 'ig_account_id');
    }

    public function matchesText(string $text): bool
    {
        if (empty($this->keywords)) {
            return true;
        }

        $textLower = strtolower(trim($text));

        foreach ($this->keywords as $keyword) {
            $kw = strtolower(trim($keyword));
            if ($kw === '') {
                continue;
            }

            if ($this->match_type === 'exact') {
                if ($textLower === $kw) {
                    return true;
                }
            } else {
                if (str_contains($textLower, $kw)) {
                    return true;
                }
            }
        }

        return false;
    }
}
