<?php

namespace App\Modules\Instagram\Models;

use App\Modules\Foundation\Models\Organization;
use App\Shared\Traits\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class InstagramAccount extends Model
{
    use HasFactory, HasUuids, BelongsToTenant, SoftDeletes;

    protected $table = 'ig_accounts';

    protected $fillable = [
        'organization_id',
        'ig_user_id',
        'username',
        'name',
        'profile_picture_url',
        'access_token',
        'token_expires_at',
        'status', // 'active', 'reconnect_needed', 'paused', 'revoked'
        'is_default',
        'connected_tools_enabled',
        'connected_at',
        'last_webhook_at',
        'last_error',
        'metadata',
    ];

    protected $hidden = [
        'access_token',
    ];

    protected $casts = [
        'access_token' => 'encrypted',
        'token_expires_at' => 'datetime',
        'is_default' => 'boolean',
        'connected_tools_enabled' => 'boolean',
        'connected_at' => 'datetime',
        'last_webhook_at' => 'datetime',
        'metadata' => 'array',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function isTokenExpiringSoon(int $days = 7): bool
    {
        if (! $this->token_expires_at) {
            return false;
        }

        return $this->token_expires_at->isPast() || now()->diffInDays($this->token_expires_at, false) <= $days;
    }

    public function daysUntilTokenExpiry(): ?int
    {
        if (! $this->token_expires_at) {
            return null;
        }

        return (int) now()->diffInDays($this->token_expires_at, false);
    }
}
