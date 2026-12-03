<?php
$current_path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$current_path = rtrim((string) $current_path, '/');
if ($current_path === '') {
    $current_path = '/';
}

$service_paths = [
    '/book-publishing',
    '/book-editing',
    '/marketing',
    '/book-formatting',
    '/book-proofreading',
];
$is_services = in_array($current_path, $service_paths, true);

function nav_active_class($path, $current_path) {
    $path = rtrim($path, '/');
    if ($path === '') {
        $path = '/';
    }
    return $current_path === $path ? ' class="is-active"' : '';
}
?>
<header class="site-header" id="siteHeader">
    <div class="container">
        <div class="header-topbar">
            <a href="mailto:info@bes-publishers.com" class="header-topbar__item">
                <img src="/assets/images/email-icon.png" alt="" width="16" height="16">
                <span>Email: info@bes-publishers.com</span>
            </a>
            <a href="tel:+18885304398" class="header-topbar__item">
                <img src="/assets/images/phone-icon.png" alt="" width="14" height="16">
                <span>Phone: +1 888 530 4398</span>
            </a>
        </div>
    </div>

    <div class="header-main">
        <div class="container header-main__inner">
            <button type="button" class="header-toggle" id="headerToggle" aria-label="Toggle menu" aria-expanded="false" aria-controls="primaryNav">
                <span></span>
                <span></span>
                <span></span>
            </button>

            <nav class="header-nav" id="primaryNav" aria-label="Primary">
                <a href="/"<?php echo nav_active_class('/', $current_path); ?>>Home</a>
                <a href="/about/"<?php echo nav_active_class('/about', $current_path); ?>>About Us</a>
                <div class="header-nav__dropdown<?php echo $is_services ? ' is-active' : ''; ?>">
                    <button type="button" class="header-nav__toggle<?php echo $is_services ? ' is-active' : ''; ?>" aria-expanded="false" aria-haspopup="true">
                        Services
                        <i class="fa-solid fa-chevron-down header-nav__caret" aria-hidden="true"></i>
                    </button>
                    <div class="header-nav__menu">
                        <a href="/book-publishing/"<?php echo nav_active_class('/book-publishing', $current_path); ?>>Book Publishing</a>
                        <a href="/book-editing/"<?php echo nav_active_class('/book-editing', $current_path); ?>>Book Editing</a>
                        <a href="/marketing/"<?php echo nav_active_class('/marketing', $current_path); ?>>Book Marketing</a>
                        <a href="/book-formatting/"<?php echo nav_active_class('/book-formatting', $current_path); ?>>Book Formatting</a>
                        <a href="/book-proofreading/"<?php echo nav_active_class('/book-proofreading', $current_path); ?>>Book Proofreading</a>
                    </div>
                </div>
                <a href="/portfolio/"<?php echo nav_active_class('/portfolio', $current_path); ?>>Portfolio</a>
                <a href="/contant-us/"<?php echo nav_active_class('/contant-us', $current_path); ?>>Contact Us</a>
            </nav>

            <a href="/" class="header-logo">
                <img src="/assets/images/logo.png" alt="BES Publishers">
            </a>

            <div class="header-actions">
                <a href="tel:+18885304398" class="header-call">Make a Call</a>
                <a href="#" class="header-cta" data-bs-toggle="modal" data-bs-target="#getStartedModal" role="button">
                    <span class="header-cta__text">Get Started</span>
                    <span class="header-cta__arrow" aria-hidden="true">
                        <img src="/assets/images/get-start-icon.png" alt="">
                    </span>
                </a>
            </div>
        </div>
    </div>
</header>



