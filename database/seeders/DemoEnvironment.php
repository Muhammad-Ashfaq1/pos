<?php

namespace Database\Seeders;

use LogicException;

final class DemoEnvironment
{
    public static function check(): void
    {
        if (! app()->environment('local', 'testing')) {
            throw new LogicException('Demo fixtures require a local or testing environment.');
        }
    }

    public static function password(): string
    {
        self::check();
        $password = (string) env('TENANT_DEMO_PASSWORD');
        if (strlen($password) < 16) {
            throw new LogicException('Supply a dedicated demo password of at least 16 characters.');
        }

        return $password;
    }
}
