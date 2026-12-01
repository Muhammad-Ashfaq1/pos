@extends('layouts.public')

@php
    $faqs = [
        ['q' => 'Who is Motorziq for?', 'a' => 'Motorziq serves garages, oil-change centers, spare-parts shops, tyre shops, battery shops, detailing centers and fleet businesses. A walkthrough can help you check how it fits your operation.'],
        ['q' => 'Can I sell parts and services at the counter?', 'a' => 'Yes. Build a sale from your shop’s products and services and issue an invoice from the POS.'],
        ['q' => 'Can my team have different permissions?', 'a' => 'Yes. Shop owners can assign team roles that control which parts of the workspace staff can access.'],
        ['q' => 'How do I find a returning vehicle?', 'a' => 'Look up a vehicle by its registration number and use the customer and vehicle records to review previous visits.'],
        ['q' => 'What happens after I register?', 'a' => 'A platform administrator reviews your application. Once your shop is approved, you can set up your catalog and team.'],
    ];
@endphp

@section('content')
<div class="scroll-progress" aria-hidden="true"><span id="scrollProgressBar"></span></div>
<nav class="navbar navbar-expand-xl landing-navbar sticky-top py-3">
    <div class="container">
        <a class="navbar-brand d-flex align-items-center gap-3" href="#home">
            <img src="{{ asset(config('branding.assets.horizontal_light')) }}" width="141" height="33" alt="Motorziq">
        </a>

        <button class="navbar-toggler border-0 shadow-none" type="button" data-bs-toggle="collapse" data-bs-target="#publicNavbar" aria-controls="publicNavbar" aria-expanded="false" aria-label="Toggle navigation">
            <span><i class="icon-base ti tabler-menu-2 fs-2 text-heading"></i></span>
        </button>

        <div class="collapse navbar-collapse" id="publicNavbar">
            <ul class="navbar-nav mx-auto align-items-lg-center gap-lg-1">
                <li class="nav-item"><a class="nav-link" href="#home">Home</a></li>
                <li class="nav-item"><a class="nav-link" href="#features">Features</a></li>
                <li class="nav-item"><a class="nav-link" href="#services">Services</a></li>
                <li class="nav-item"><a class="nav-link" href="#modules">Modules</a></li>
                <li class="nav-item"><a class="nav-link" href="#how-it-works">How It Works</a></li>
                <li class="nav-item"><a class="nav-link" href="#faq">FAQ</a></li>
                <li class="nav-item"><a class="nav-link" href="#contact">Contact</a></li>
            </ul>

            <div class="d-flex flex-column flex-xl-row gap-2 mt-3 mt-xl-0">
                <a href="{{ route('login') }}" class="btn btn-label-secondary">Login</a>
                <a href="{{ route('register') }}" class="btn btn-primary">Register Your Shop</a>
            </div>
        </div>
    </div>
</nav>

<main>
    <section id="home" class="mz-hero">
        <div class="container mz-hero-grid">
            <div>
                <p class="mz-eyebrow"><span aria-hidden="true"></span>{{ config('branding.category') }}</p>
                <h1>The Engine Behind <em>Your Business.</em></h1>
                <p class="mz-lead">From the first oil change to the next parts sale, Motorziq connects your counter, stockroom and vehicle records.</p>
                <div class="mz-actions">
                    <a href="{{ route('register') }}" class="btn btn-primary">Register your shop <span aria-hidden="true">↗</span></a>
                    <button type="button" class="btn mz-secondary" data-bs-toggle="modal" data-bs-target="#demoModal">Request a demo</button>
                </div>
            </div>
            <div class="mz-brand-panel">
                <div class="mz-orbit" aria-hidden="true"></div>
                <img src="{{ asset(config('branding.assets.logo_dark')) }}" width="240" height="240" alt="">
                <div class="mz-signature"><span>Motorziq</span><bdi lang="ar" dir="rtl">{{ config('branding.arabic_name') }}</bdi></div>
            </div>
        </div>
    </section>

    <section class="mz-section" id="features">
        <div class="container">
            <p class="mz-eyebrow">Shop operations</p>
            <h2>At the counter and in the workshop</h2>
            <div class="mz-cards">
                @foreach ([
                    ['tabler-receipt', 'POS billing', 'Add parts and services to a sale, issue an invoice and find the record when a customer returns.'],
                    ['tabler-box', 'Parts and stock', 'Keep product quantities and prices together so staff can check a part before adding it to a sale.'],
                    ['tabler-car', 'Vehicle history', 'Find a plate number, identify the customer and review the vehicle’s previous visits.'],
                ] as [$icon, $title, $detail])
                    <article><i class="icon-base ti {{ $icon }}" aria-hidden="true"></i><h3>{{ $title }}</h3><p>{{ $detail }}</p></article>
                @endforeach
            </div>
        </div>
    </section>

    <section class="mz-section mz-wash" id="services">
        <div class="container mz-split">
            <div><p class="mz-eyebrow">Who we serve</p><h2>Built for automotive businesses</h2></div>
            <ul class="mz-businesses">
                @foreach (['Garages', 'Oil-change centers', 'Spare-parts shops', 'Tyre shops', 'Battery shops', 'Detailing centers', 'Fleet businesses'] as $business)
                    <li>{{ $business }}</li>
                @endforeach
            </ul>
        </div>
    </section>

    <section class="mz-section" id="modules">
        <div class="container mz-split">
            <div><p class="mz-eyebrow">Workspace modules</p><h2>Find the record you need</h2></div>
            <dl class="mz-records">
                <dt>Customers and vehicles</dt><dd>Keep each customer’s contact details alongside their vehicles and registration numbers.</dd>
                <dt>Products and services</dt><dd>Organize the parts you sell and the work your shop performs in one catalog.</dd>
                <dt>Team access</dt><dd>Assign roles to the people who manage the shop and serve customers at the counter.</dd>
            </dl>
        </div>
    </section>

    <section class="mz-section mz-wash" id="how-it-works">
        <div class="container mz-split">
            <div><p class="mz-eyebrow">Getting started</p><h2>Open your shop workspace</h2></div>
            <ol class="mz-steps">
                <li><strong>Register your shop</strong><p>Submit your business and owner details using the registration form.</p></li>
                <li><strong>Wait for approval</strong><p>A platform administrator reviews the registration and activates approved shops.</p></li>
                <li><strong>Prepare the counter</strong><p>Add products, services and team members, then start recording sales.</p></li>
            </ol>
        </div>
    </section>

    <section class="mz-section" id="plans">
        <div class="container">
            <p class="mz-eyebrow">Plans &amp; pricing</p><h2>Choose a plan for your shop</h2>
            <div class="mz-cards">
                @foreach ([
                    ['Starter Shop', 'For a single counter moving from paper records to POS billing.'],
                    ['Business Growth', 'For busy shops organizing stock, customer records and team access.'],
                    ['Enterprise Network', 'For businesses discussing a broader rollout and their reporting requirements.'],
                ] as [$plan, $detail])
                    <article><h3>{{ $plan }}</h3><p>{{ $detail }}</p><a href="#contact">Contact Us</a><small>For final pricing</small></article>
                @endforeach
            </div>
        </div>
    </section>

    <section class="mz-section mz-wash" id="faq">
        <div class="container mz-split">
            <div><p class="mz-eyebrow">FAQ</p><h2>Questions from the shop floor</h2></div>
            <div>
                <div class="accordion" id="faqAccordion">
                    @foreach ($faqs as $index => $faq)
                        <div class="accordion-item">
                            <h2 class="accordion-header" id="faq-heading-{{ $index }}">
                                <button class="accordion-button {{ $index !== 0 ? 'collapsed' : '' }}" type="button" data-bs-toggle="collapse" data-bs-target="#faq-collapse-{{ $index }}" aria-expanded="{{ $index === 0 ? 'true' : 'false' }}" aria-controls="faq-collapse-{{ $index }}">
                                    {{ $faq['q'] }}
                                </button>
                            </h2>
                            <div id="faq-collapse-{{ $index }}" class="accordion-collapse collapse {{ $index === 0 ? 'show' : '' }}" aria-labelledby="faq-heading-{{ $index }}" data-bs-parent="#faqAccordion">
                                <div class="accordion-body text-muted">
                                    {{ $faq['a'] }}
                                </div>
                            </div>
                        </div>
                    @endforeach
                </div>
            </div>
        </div>
    </section>

    <section class="mz-section" id="contact">
        <div class="container">
            @if (session('demo_success'))
                <div class="alert alert-success" role="alert">{{ session('demo_success') }}</div>
            @endif
            <div class="mz-contact"><div><p class="mz-eyebrow">Contact</p><h2>See Motorziq at your counter</h2>
                <p>Tell us how your business works and what you’d like to see in a walkthrough.</p></div>
                <button type="button" class="btn btn-primary" data-bs-toggle="modal" data-bs-target="#demoModal">Request a demo</button>
            </div>
        </div>
    </section>
</main>

<div class="modal fade" id="demoModal" tabindex="-1" aria-labelledby="demoModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered modal-lg">
        <div class="modal-content border-0">
            <div class="modal-header border-0 pb-0">
                <div>
                    <span class="section-kicker mb-2"><i class="icon-base ti tabler-calendar-event"></i> Request A Demo</span>
                    <h4 class="fw-bolder mb-1" id="demoModalLabel">See Motorziq at the counter</h4>
                    <p class="text-muted mb-0">Tell us a little about your business and our team will reach out to schedule a walkthrough.</p>
                </div>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body">
                <form method="POST" action="{{ route('demo.request.store') }}" novalidate>
                    @csrf
                    <div class="row g-3">
                        <div class="col-md-6">
                            <label class="form-label" for="demo_name">Your Name <span class="text-danger">*</span></label>
                            <input type="text" class="form-control @error('name') is-invalid @enderror" id="demo_name" name="name" value="{{ old('name') }}" required>
                            @error('name') <div class="invalid-feedback">{{ $message }}</div> @enderror
                        </div>
                        <div class="col-md-6">
                            <label class="form-label" for="demo_business_name">Business Name</label>
                            <input type="text" class="form-control @error('business_name') is-invalid @enderror" id="demo_business_name" name="business_name" value="{{ old('business_name') }}">
                            @error('business_name') <div class="invalid-feedback">{{ $message }}</div> @enderror
                        </div>
                        <div class="col-md-6">
                            <label class="form-label" for="demo_email">Email <span class="text-danger">*</span></label>
                            <input type="email" class="form-control @error('email') is-invalid @enderror" id="demo_email" name="email" value="{{ old('email') }}" required>
                            @error('email') <div class="invalid-feedback">{{ $message }}</div> @enderror
                        </div>
                        <div class="col-md-6">
                            <label class="form-label" for="demo_phone">Phone</label>
                            <input type="text" class="form-control @error('phone') is-invalid @enderror" id="demo_phone" name="phone" value="{{ old('phone') }}">
                            @error('phone') <div class="invalid-feedback">{{ $message }}</div> @enderror
                        </div>
                        <div class="col-12">
                            <label class="form-label" for="demo_business_type">Type Of Business</label>
                            <select class="form-select @error('business_type') is-invalid @enderror" id="demo_business_type" name="business_type">
                                <option value="">Select a category</option>
                                @foreach ([
                                    'Car garage / workshop',
                                    'Oil change / quick lube',
                                    'Tire & brake center',
                                    'Car wash & detailing',
                                    'Multi-service auto center',
                                    'Other',
                                ] as $type)
                                    <option value="{{ $type }}" @selected(old('business_type') === $type)>{{ $type }}</option>
                                @endforeach
                            </select>
                            @error('business_type') <div class="invalid-feedback">{{ $message }}</div> @enderror
                        </div>
                        <div class="col-12">
                            <label class="form-label" for="demo_message">What would you like to see?</label>
                            <textarea class="form-control @error('message') is-invalid @enderror" id="demo_message" name="message" rows="3" placeholder="Tell us about your shop, number of staff, or anything specific you want to cover.">{{ old('message') }}</textarea>
                            @error('message') <div class="invalid-feedback">{{ $message }}</div> @enderror
                        </div>
                        <div class="col-12 d-grid d-sm-flex gap-2 justify-content-sm-end">
                            <button type="button" class="btn btn-label-secondary" data-bs-dismiss="modal">Cancel</button>
                            <button type="submit" class="btn btn-primary">
                                <i class="icon-base ti tabler-send me-1"></i>Request My Demo
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    </div>
</div>

<a href="#home" id="backToTop" class="back-to-top" aria-label="Back to top">
    <i class="icon-base ti tabler-arrow-up"></i>
</a>

<footer class="mz-footer">
    <div class="container">
        <img src="{{ asset(config('branding.assets.horizontal_dark')) }}" width="153" height="36" alt="Motorziq">
        <p>{{ config('branding.attribution') }}</p>
        <nav aria-label="Footer">
            <a href="#features">Features</a><a href="#services">Services</a><a href="#modules">Modules</a>
            <a href="#how-it-works">How it works</a><a href="#plans">Pricing</a><a href="#faq">FAQ</a><a href="#contact">Contact</a>
            <a href="{{ route('login') }}">Login</a><a href="{{ route('register') }}">Register</a>
            <button type="button" data-bs-toggle="modal" data-bs-target="#demoModal">Request a demo</button>
        </nav>
    </div>
</footer>
@endsection

@section('scripts')
@php
    $structuredData = [
        [
            '@context' => 'https://schema.org',
            '@type' => 'SoftwareApplication',
            'name' => config('branding.display_name'),
            'applicationCategory' => 'BusinessApplication',
            'operatingSystem' => 'Web',
            'url' => url('/'),
            'image' => asset(config('branding.assets.social')),
            'description' => 'Automotive Business OS for POS billing, inventory and vehicle records.',
            'publisher' => ['@type' => 'Organization', 'name' => config('branding.parent_company')],
            'audience' => [
                '@type' => 'BusinessAudience',
                'name' => 'Car garages, oil change shops, tire and brake centers, detailing studios, auto repair workshops, spare parts shops',
            ],
        ],
        [
            '@context' => 'https://schema.org',
            '@type' => 'Organization',
            'name' => config('branding.parent_company'),
            'brand' => [
                '@type' => 'Brand',
                'name' => config('branding.display_name'),
                'alternateName' => config('branding.arabic_name'),
                'logo' => asset(config('branding.assets.horizontal_light')),
                'slogan' => config('branding.tagline'),
            ],
        ],
        [
            '@context' => 'https://schema.org',
            '@type' => 'FAQPage',
            'mainEntity' => collect($faqs)->map(fn ($faq) => [
                '@type' => 'Question',
                'name' => $faq['q'],
                'acceptedAnswer' => ['@type' => 'Answer', 'text' => $faq['a']],
            ])->values()->all(),
        ],
    ];
@endphp
@foreach ($structuredData as $schema)
<script type="application/ld+json">{!! json_encode($schema, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) !!}</script>
@endforeach
<script>
    (function () {
        // Solidify navbar background after scrolling past the hero.
        var navbar = document.querySelector('.landing-navbar');
        var backToTop = document.getElementById('backToTop');
        var progressBar = document.getElementById('scrollProgressBar');
        var onScroll = function () {
            if (navbar) {
                navbar.classList.toggle('is-scrolled', window.scrollY > 24);
            }
            if (backToTop) {
                backToTop.classList.toggle('is-visible', window.scrollY > 600);
            }
            if (progressBar) {
                var max = document.documentElement.scrollHeight - window.innerHeight;
                progressBar.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + '%';
            }
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();

        // Highlight the nav link of the section currently in view.
        if (window.bootstrap && bootstrap.ScrollSpy) {
            new bootstrap.ScrollSpy(document.body, { target: '#publicNavbar', rootMargin: '-30% 0px -60% 0px' });
        }

    })();
</script>

@if ($errors->any())
<script>
    document.addEventListener('DOMContentLoaded', function () {
        var modalEl = document.getElementById('demoModal');
        if (modalEl && window.bootstrap) {
            bootstrap.Modal.getOrCreateInstance(modalEl).show();
        }
    });
</script>
@endif
@endsection
