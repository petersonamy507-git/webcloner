(function () {
    var header = document.getElementById('siteHeader');
    var toggle = document.getElementById('headerToggle');
    var nav = document.getElementById('primaryNav');
    var placeholder = null;
    var overlay = null;
    var navHome = null;
    var mobileMq = window.matchMedia('(max-width: 991px)');

    if (header) {
        placeholder = document.createElement('div');
        placeholder.className = 'site-header-placeholder';
        placeholder.setAttribute('aria-hidden', 'true');
        header.parentNode.insertBefore(placeholder, header);

        function syncHeader() {
            if (window.scrollY > 10) {
                header.classList.add('is-scrolled');
            } else {
                header.classList.remove('is-scrolled');
            }
            placeholder.style.height = header.offsetHeight + 'px';
        }

        syncHeader();
        window.addEventListener('scroll', syncHeader, { passive: true });
        window.addEventListener('resize', syncHeader);
    }

    if (nav) {
        navHome = { parent: nav.parentNode, next: nav.nextSibling };
        overlay = document.createElement('div');
        overlay.className = 'header-nav-overlay';
        overlay.setAttribute('aria-hidden', 'true');
        document.body.appendChild(overlay);
    }

    function placeNavForViewport() {
        if (!nav || !navHome) return;
        if (mobileMq.matches) {
            if (nav.parentNode !== document.body) {
                document.body.appendChild(nav);
            }
        } else if (nav.parentNode === document.body) {
            if (navHome.next && navHome.next.parentNode === navHome.parent) {
                navHome.parent.insertBefore(nav, navHome.next);
            } else {
                navHome.parent.appendChild(nav);
            }
        }
    }

    placeNavForViewport();

    function closeNav() {
        if (!nav || !toggle) return;
        nav.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
        document.body.classList.remove('nav-open');
        document.documentElement.classList.remove('nav-open');
        if (overlay) overlay.classList.remove('is-open');
        var dropdown = nav.querySelector('.header-nav__dropdown');
        var dropdownToggle = nav.querySelector('.header-nav__toggle');
        if (dropdown) dropdown.classList.remove('is-open');
        if (dropdownToggle) dropdownToggle.setAttribute('aria-expanded', 'false');
    }

    function openNav() {
        if (!nav || !toggle) return;
        placeNavForViewport();
        nav.classList.add('is-open');
        toggle.setAttribute('aria-expanded', 'true');
        document.body.classList.add('nav-open');
        document.documentElement.classList.add('nav-open');
        if (overlay) overlay.classList.add('is-open');
    }

    if (toggle && nav) {
        toggle.addEventListener('click', function (e) {
            e.stopPropagation();
            if (nav.classList.contains('is-open')) {
                closeNav();
            } else {
                openNav();
            }
        });
    }

    var dropdown = nav ? nav.querySelector('.header-nav__dropdown') : null;
    if (dropdown) {
        var dropdownToggle = dropdown.querySelector('.header-nav__toggle');
        if (dropdownToggle) {
            dropdownToggle.addEventListener('click', function (e) {
                if (mobileMq.matches) {
                    e.preventDefault();
                    e.stopPropagation();
                    var open = dropdown.classList.toggle('is-open');
                    dropdownToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
                }
            });
        }
    }

    if (nav) {
        nav.querySelectorAll('a').forEach(function (link) {
            link.addEventListener('click', function () {
                if (mobileMq.matches) {
                    closeNav();
                }
            });
        });
    }

    if (overlay) {
        overlay.addEventListener('click', closeNav);
    }

    function onViewportChange() {
        placeNavForViewport();
        if (!mobileMq.matches) {
            closeNav();
        }
    }

    if (typeof mobileMq.addEventListener === 'function') {
        mobileMq.addEventListener('change', onViewportChange);
    } else if (typeof mobileMq.addListener === 'function') {
        mobileMq.addListener(onViewportChange);
    }

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') closeNav();
    });
})();

(function () {
    if (typeof Swiper === 'undefined') return;

    var portfolioEl = document.querySelector('.index-sec6__swiper');
    if (portfolioEl) {
        new Swiper(portfolioEl, {
            effect: 'coverflow',
            grabCursor: true,
            centeredSlides: true,
            slidesPerView: 'auto',
            loop: true,
            speed: 500,
            autoplay: {
                delay: 2500,
                disableOnInteraction: false,
                pauseOnMouseEnter: true
            },
            coverflowEffect: {
                rotate: 0,
                stretch: -40,
                depth: 180,
                modifier: 1.4,
                slideShadows: false
            },
            navigation: {
                nextEl: '.index-sec6__nav--next',
                prevEl: '.index-sec6__nav--prev'
            }
        });
    }

    var testiEl = document.querySelector('.index-sec7__swiper');
    if (testiEl) {
        new Swiper(testiEl, {
            effect: 'fade',
            fadeEffect: { crossFade: true },
            loop: true,
            speed: 450,
            pagination: {
                el: '.index-sec7__dots',
                clickable: true
            },
            navigation: {
                nextEl: '.index-sec7__btn--down',
                prevEl: '.index-sec7__btn--up'
            }
        });
    }
})();
