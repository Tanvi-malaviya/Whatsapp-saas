<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

     'meta' => [
        'verify_token' => env('META_VERIFY_TOKEN', ''),
    ],

    'instagram' => [
        'app_id' => env('INSTAGRAM_APP_ID', env('META_APP_ID', '')),
        'app_secret' => env('INSTAGRAM_APP_SECRET', env('META_APP_SECRET', '')),
        'config_id' => env('INSTAGRAM_CONFIG_ID', ''),
        'verify_token' => env('INSTAGRAM_VERIFY_TOKEN', env('META_VERIFY_TOKEN', 'sathwara_ig_verify_token')),
        'graph_version' => env('INSTAGRAM_GRAPH_VERSION', 'v23.0'),
    ],

];
