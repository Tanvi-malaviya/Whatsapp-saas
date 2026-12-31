<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('system_error_logs')) {
            Schema::create('system_error_logs', function (Blueprint $table) {
                $table->id();
                $table->string('severity', 20)->index(); // High, Normal, Small
                $table->unsignedSmallInteger('status_code')->nullable()->index();
                $table->string('error_type', 100)->default('Application Error');
                $table->text('message');
                $table->string('exception_class')->nullable();
                $table->string('file')->nullable();
                $table->unsignedInteger('line')->nullable();
                $table->string('url', 500)->nullable();
                $table->string('method', 12)->nullable();
                $table->unsignedBigInteger('user_id')->nullable();
                $table->string('organization_id', 64)->nullable();
                $table->string('fix_action', 64)->nullable();
                $table->string('fix_label', 100)->nullable();
                $table->boolean('is_resolved')->default(false)->index();
                $table->timestamp('resolved_at')->nullable();
                $table->unsignedInteger('occurrences')->default(1);
                $table->timestamp('last_seen_at')->useCurrent();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('system_error_logs');
    }
};
