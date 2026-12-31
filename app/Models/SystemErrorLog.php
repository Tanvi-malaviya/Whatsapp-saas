<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SystemErrorLog extends Model
{
    protected $table = 'system_error_logs';

    protected $fillable = [
        'severity',
        'status_code',
        'error_type',
        'message',
        'exception_class',
        'file',
        'line',
        'url',
        'method',
        'user_id',
        'organization_id',
        'fix_action',
        'fix_label',
        'is_resolved',
        'resolved_at',
        'occurrences',
        'last_seen_at',
    ];

    protected function casts(): array
    {
        return [
            'status_code' => 'integer',
            'line' => 'integer',
            'user_id' => 'integer',
            'is_resolved' => 'boolean',
            'occurrences' => 'integer',
            'resolved_at' => 'datetime',
            'last_seen_at' => 'datetime',
        ];
    }
}
