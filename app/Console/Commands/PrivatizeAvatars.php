<?php

namespace App\Console\Commands;

use App\Models\Customer;
use App\Models\User;
use App\Support\AccountSettings;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

class PrivatizeAvatars extends Command
{
    protected $signature = 'app:privatize-avatars {--apply : Copy, verify and remove the old public file}';

    protected $description = 'Check referenced legacy avatars before moving them to private storage';

    public function handle(): int
    {
        $public = Storage::disk('public');
        $private = Storage::disk('account-media');
        $pending = $moved = $unresolved = 0;
        foreach ([User::query(), Customer::withoutTenantScope()] as $query) {
            foreach ($query->whereNotNull('avatar')->lazyById() as $account) {
                $path = AccountSettings::ownedAvatar($account);
                if (! $path || (! $public->exists($path) && ! $private->exists($path))) {
                    $unresolved++;
                    continue;
                }
                if (! $public->exists($path)) {
                    continue;
                }
                $pending++;
                if (! $this->option('apply')) {
                    continue;
                }
                if (! $private->exists($path)) {
                    $stream = $public->readStream($path);
                    if (! is_resource($stream)) {
                        $unresolved++;
                        continue;
                    }
                    try {
                        $private->put($path, $stream);
                    } finally {
                        if (is_resource($stream)) {
                            fclose($stream);
                        }
                    }
                }
                if ($private->checksum($path, ['checksum_algo' => 'sha256']) !== $public->checksum($path, ['checksum_algo' => 'sha256'])) {
                    $unresolved++;
                    continue;
                }
                $public->delete($path) ? $moved++ : $unresolved++;
            }
        }
        $this->info("Public referenced: {$pending}. Moved: {$moved}. Unresolved: {$unresolved}.");
        return $unresolved ? self::FAILURE : self::SUCCESS;
    }
}
