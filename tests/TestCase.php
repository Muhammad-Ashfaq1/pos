<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\Http;
use LogicException;

abstract class TestCase extends BaseTestCase
{
    public function createApplication()
    {
        $app = parent::createApplication();
        if (! $app->environment('testing') || config('database.default') !== 'sqlite'
            || config('database.connections.sqlite.database') !== ':memory:') {
            throw new LogicException('This suite requires an isolated in-memory test database.');
        }
        foreach (array_keys(config('mail.mailers')) as $name) {
            config(["mail.mailers.$name" => ['transport' => 'array']]);
        }
        Http::preventStrayRequests();

        return $app;
    }
}
