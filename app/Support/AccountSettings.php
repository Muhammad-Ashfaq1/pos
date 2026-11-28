<?php

namespace App\Support;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/**
 * Shared Profile / Password (Account Settings) view data for staff + customer.
 */
final class AccountSettings
{
    /**
     * @return array{first_name: string, last_name: string}
     */
    public static function splitName(?string $name): array
    {
        $parts = preg_split('/\s+/', trim((string) $name), 2) ?: [];

        return [
            'first_name' => $parts[0] ?? '',
            'last_name' => $parts[1] ?? '',
        ];
    }

    public static function combineName(string $firstName, string $lastName): string
    {
        return trim($firstName.' '.$lastName);
    }

    public static function avatarUrl(?object $account): ?string
    {
        return $account && self::ownedAvatar($account) ? route('account.avatar') : null;
    }

    private static function folder(object $account): string
    {
        return 'avatars/'.($account instanceof \App\Models\Customer ? 'customers' : 'users').'/'.$account->getKey();
    }

    public static function ownedAvatar(object $account): ?string
    {
        $path = (string) $account->avatar;
        return dirname($path) === self::folder($account)
            && preg_match('/\A[a-zA-Z0-9_-]+\.(?:jpe?g|png|gif|webp)\z/i', basename($path)) ? $path : null;
    }

    public static function storeAvatar(object $account, UploadedFile $file): string
    {
        $old = self::ownedAvatar($account);
        $disk = Storage::disk('account-media');
        $path = $file->store(self::folder($account), 'account-media');
        try {
            $account->forceFill(['avatar' => $path])->saveOrFail();
        } catch (\Throwable $exception) {
            $disk->delete($path);
            throw $exception;
        }
        if ($old && $old !== $path) {
            \Illuminate\Support\Facades\DB::afterCommit(fn () => $disk->delete($old));
        }
        return $path;
    }

    /**
     * @return array<string, mixed>
     */
    public static function viewData(
        object $account,
        string $layout,
        string $active,
    ): array {
        $names = self::splitName($account->name ?? '');

        return [
            'account' => $account,
            'accountSettingsLayout' => $layout,
            'accountSettingsActive' => $active,
            'accountFirstName' => old('first_name', $names['first_name']),
            'accountLastName' => old('last_name', $names['last_name']),
            'accountAvatarUrl' => self::avatarUrl($account),
        ];
    }
}
