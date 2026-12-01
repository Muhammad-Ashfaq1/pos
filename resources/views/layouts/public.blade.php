<!doctype html>
<html
    lang="en"
    class="layout-wide"
    dir="ltr"
    data-skin="default"
    data-bs-theme="light"
    data-assets-path="{{ asset('assets') }}/"
    data-template="vertical-menu-template">
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="index, follow" />
    @php
        $pageTitle = config('branding.display_name').' | '.config('branding.category');
        $description = 'Motorziq connects POS billing, inventory, customers and vehicle records for automotive businesses. A product by Obtain Solutions.';
    @endphp
    <title>{{ $pageTitle }}</title>
    <meta name="description" content="{{ $description }}" />
    <meta name="keywords" content="Motorziq, automotive business OS, garage POS, oil change billing, vehicle records, spare parts inventory" />
    <meta name="author" content="{{ config('branding.parent_company') }}" />
    <link rel="canonical" href="{{ url()->current() }}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="{{ config('branding.display_name') }}" />
    <meta property="og:title" content="{{ $pageTitle }}" />
    <meta property="og:description" content="{{ $description }}" />
    <meta property="og:url" content="{{ url()->current() }}" />
    <meta property="og:image" content="{{ asset(config('branding.assets.social')) }}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="Motorziq. The Engine Behind Your Business." />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="{{ $pageTitle }}" />
    <meta name="twitter:description" content="{{ $description }}" />
    <meta name="twitter:image" content="{{ asset(config('branding.assets.social')) }}" />
    <meta name="twitter:image:alt" content="Motorziq. The Engine Behind Your Business." />
    <link rel="icon" type="image/png" sizes="32x32" href="{{ asset(config('branding.assets.favicon')) }}" />
    @include('layouts.partials.pwa-head', ['installTitle' => config('branding.display_name'), 'installTheme' => config('branding.colors.navy')])

    <link rel="stylesheet" href="{{ asset('assets/vendor/fonts/iconify-icons.css') }}" />
    <link rel="stylesheet" href="{{ asset('assets/vendor/libs/node-waves/node-waves.css') }}" />
    <link rel="stylesheet" href="{{ asset('assets/vendor/libs/pickr/pickr-themes.css') }}" />
    <link rel="stylesheet" href="{{ asset('assets/vendor/css/core.css') }}" />
    <link rel="stylesheet" href="{{ asset('assets/css/demo.css') }}" />
    <link rel="stylesheet" href="{{ asset('assets/vendor/libs/perfect-scrollbar/perfect-scrollbar.css') }}" />
    <link rel="stylesheet" href="{{ asset('assets/css/motorziq-brand.css') }}" />
    <link rel="stylesheet" href="{{ asset('assets/css/public-landing.css') }}?v={{ filemtime(public_path('assets/css/public-landing.css')) }}" />

    <script src="{{ asset('assets/vendor/js/helpers.js') }}"></script>
    <script src="{{ asset('assets/js/config.js') }}"></script>

    @yield('styles')
</head>
<body class="motorziq-brand">
    @yield('content')

    <script src="{{ asset('assets/vendor/libs/jquery/jquery.js') }}"></script>
    <script src="{{ asset('assets/vendor/libs/popper/popper.js') }}"></script>
    <script src="{{ asset('assets/vendor/js/bootstrap.js') }}"></script>
    <script src="{{ asset('assets/vendor/libs/node-waves/node-waves.js') }}"></script>
    <script src="{{ asset('assets/vendor/libs/pickr/pickr.js') }}"></script>
    <script src="{{ asset('assets/vendor/libs/perfect-scrollbar/perfect-scrollbar.js') }}"></script>
    <script src="{{ asset('assets/vendor/libs/hammer/hammer.js') }}"></script>
    <script src="{{ asset('assets/vendor/libs/i18n/i18n.js') }}"></script>
    <script src="{{ asset('assets/vendor/js/menu.js') }}"></script>
    <script src="{{ asset('assets/js/main.js') }}"></script>

    @yield('scripts')
</body>
</html>
