<?php

namespace App\Modules\Instagram\Models;

use App\Modules\Foundation\Models\Organization;
use App\Shared\Traits\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InstagramProcessedComment extends Model
{
    use HasFactory, HasUuids, BelongsToTenant;

    protected $table = 'ig_processed_comments';

    protected $fillable = [
        'organization_id',
        'ig_account_id',
        'comment_id',
        'user_id',
        'post_id',
        'comment_text',
        'processed_at',
    ];

    protected $casts = [
        'processed_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }
}
