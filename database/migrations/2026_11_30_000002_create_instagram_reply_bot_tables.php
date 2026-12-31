<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('ig_accounts')) {
            Schema::create('ig_accounts', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->foreignUuid('organization_id')->constrained('organizations')->cascadeOnDelete();
                $table->string('ig_user_id'); // Instagram Business/Creator Account ID
                $table->string('username'); // @handle
                $table->string('name')->nullable();
                $table->text('profile_picture_url')->nullable();
                $table->text('access_token'); // Encrypted long-lived token (~60 days)
                $table->timestamp('token_expires_at')->nullable();
                $table->string('status')->default('active'); // active, reconnect_needed, paused, revoked
                $table->boolean('is_default')->default(false);
                $table->boolean('connected_tools_enabled')->default(true);
                $table->timestamp('connected_at')->nullable();
                $table->timestamp('last_webhook_at')->nullable();
                $table->text('last_error')->nullable();
                $table->json('metadata')->nullable();
                $table->timestamps();
                $table->softDeletes();

                $table->index(['organization_id', 'status']);
                $table->index(['ig_user_id']);
                $table->unique(['organization_id', 'ig_user_id']);
            });
        }

        if (! Schema::hasTable('ig_oauth_states')) {
            Schema::create('ig_oauth_states', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->string('state')->unique();
                $table->foreignUuid('organization_id')->constrained('organizations')->cascadeOnDelete();
                $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                $table->timestamp('expires_at');
                $table->timestamps();

                $table->index(['state', 'expires_at']);
            });
        }

        if (! Schema::hasTable('ig_automations')) {
            Schema::create('ig_automations', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->foreignUuid('organization_id')->constrained('organizations')->cascadeOnDelete();
                $table->uuid('ig_account_id')->nullable();
                $table->string('name');
                $table->string('trigger_type')->default('comment_to_dm'); // comment_to_dm, dm_keyword, all_comments
                $table->json('keywords')->nullable(); // ["price", "cost", "dm"]
                $table->string('match_type')->default('contains'); // contains, exact
                $table->string('post_id')->nullable(); // null for all posts/reels or specific post ID
                $table->text('public_reply_text')->nullable(); // "Check your DMs! 📩"
                $table->text('private_reply_text'); // DM sent to user
                $table->json('quick_replies')->nullable(); // Buttons / quick reply options
                $table->boolean('ai_fallback_enabled')->default(false);
                $table->boolean('human_handoff_enabled')->default(true);
                $table->boolean('is_active')->default(true);
                $table->json('metadata')->nullable();
                $table->timestamps();

                $table->index(['organization_id', 'is_active']);
                $table->index(['organization_id', 'trigger_type']);
            });
        }

        if (! Schema::hasTable('ig_processed_comments')) {
            Schema::create('ig_processed_comments', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->foreignUuid('organization_id')->constrained('organizations')->cascadeOnDelete();
                $table->string('ig_account_id');
                $table->string('comment_id');
                $table->string('user_id')->nullable();
                $table->string('post_id')->nullable();
                $table->text('comment_text')->nullable();
                $table->timestamp('processed_at');
                $table->timestamps();

                $table->unique(['organization_id', 'comment_id']);
            });
        }

        if (Schema::hasTable('conversations') && ! Schema::hasColumn('conversations', 'channel_type')) {
            Schema::table('conversations', function (Blueprint $table) {
                $table->string('channel_type')->default('whatsapp')->after('channel_id');
                $table->string('ig_account_id')->nullable()->after('channel_type');
            });
        }

        if (Schema::hasTable('messages') && ! Schema::hasColumn('messages', 'channel_type')) {
            Schema::table('messages', function (Blueprint $table) {
                $table->string('channel_type')->default('whatsapp')->after('type');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('ig_processed_comments');
        Schema::dropIfExists('ig_automations');
        Schema::dropIfExists('ig_oauth_states');
        Schema::dropIfExists('ig_accounts');

        if (Schema::hasTable('conversations') && Schema::hasColumn('conversations', 'channel_type')) {
            Schema::table('conversations', function (Blueprint $table) {
                $table->dropColumn(['channel_type', 'ig_account_id']);
            });
        }

        if (Schema::hasTable('messages') && Schema::hasColumn('messages', 'channel_type')) {
            Schema::table('messages', function (Blueprint $table) {
                $table->dropColumn('channel_type');
            });
        }
    }
};
