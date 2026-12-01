@php
    $horizontal = $horizontal ?? false;
    $height = $size ?? 30;
    $width = $horizontal ? round($height * 307 / 72) : $height;
    $light = $horizontal ? 'horizontal_light' : 'logo';
    $dark = $horizontal ? 'horizontal_dark' : 'logo_dark';
@endphp
<span @class(['motorziq-logo', 'motorziq-lockup' => $horizontal])>
    <img class="motorziq-logo-light" src="{{ asset(config('branding.assets.'.$light)) }}"
         width="{{ $width }}" height="{{ $height }}" alt="{{ ($decorative ?? false) ? '' : config('branding.display_name') }}">
    <img class="motorziq-logo-dark" src="{{ asset(config('branding.assets.'.$dark)) }}"
         width="{{ $width }}" height="{{ $height }}" alt="{{ ($decorative ?? false) ? '' : config('branding.display_name') }}">
</span>
