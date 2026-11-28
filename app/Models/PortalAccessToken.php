<?php

namespace App\Models;

use Laravel\Sanctum\PersonalAccessToken;

class PortalAccessToken extends PersonalAccessToken
{
    protected $table = 'personal_access_tokens';

    public function tokenable()
    {
        // Resolve the authenticated principal first. The customer middleware checks
        // current shop status before initializing scope for any business query.
        return parent::tokenable()->withoutGlobalScope('tenant');
    }
}
