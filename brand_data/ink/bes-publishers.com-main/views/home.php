<?php
$page_title = 'BES Publisher: Full-Service Book Publishing Company';
$meta_description = 'Work with a best book publishing company that handles editing, ghostwriting, formatting, and cover design, while you keep full ownership and royalties.';
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include(__DIR__ . '/../includes/head.php'); ?>
</head>
<body>

    <section class="home-banner">
        <?php include(__DIR__ . '/../includes/header.php'); ?>
        <div class="container home-banner__inner">
            <div class="home-banner__content">
                <p class="home-banner__eyebrow">Best Book Publishing Company in USA</p>
                <h1 class="home-banner__title">Turn Your Publishing Dream into Reality with BES Publisher</h1>
                <p class="home-banner__text">BES Publisher helps you publish on your terms. Keep 100% ownership of your work, retain all royalties, and enjoy complete creative control throughout the publishing process. With a dedicated publishing consultant and project manager by your side, you&rsquo;ll receive expert guidance from manuscript to marketplace.</p>
                <div class="home-banner__actions">
                    <a href="javascript:;" class="banner-chat-btn" onclick="setButtonURL();" role="button">
                        <span class="banner-chat-btn__text">Live Chat</span>
                        <span class="banner-chat-btn__icon" aria-hidden="true">
                            <img src="/assets/images/live-chat-icon.png" alt="">
                        </span>
                    </a>
                    <a href="tel:+18885304398" class="banner-call-link">Make a Call</a>
                </div>
            </div>

            <div class="home-banner__form-wrap">
                <div class="banner-form">
                    <img src="/assets/images/form-bg.png" alt="" class="banner-form__bg" aria-hidden="true">
                    <form class="banner-form__body" action="/leads/" method="POST">

                        <h2 class="banner-form__title">Claim Your <span>50% Discount</span></h2>
                        <p class="banner-form__subtitle">The World Is Waiting to Read Your Story</p>

                        <label class="banner-form__field">
                            <i class="fa-regular fa-user" aria-hidden="true"></i>
                            <input type="text" name="name" placeholder="Your Name*" required>
                        </label>
                        <label class="banner-form__field">
                            <i class="fa-regular fa-envelope" aria-hidden="true"></i>
                            <input type="email" name="email" placeholder="Email*" required>
                        </label>
                        <label class="banner-form__field">
                            <i class="fa-solid fa-phone" aria-hidden="true"></i>
                            <input type="tel" name="phone" placeholder="Phone*" required>
                        </label>
                        <label class="banner-form__field banner-form__field--message">
                            <i class="fa-regular fa-comment-dots" aria-hidden="true"></i>
                            <textarea name="brief" placeholder="Message*" rows="3" required></textarea>
                        </label>

                        <button type="submit" class="banner-form__submit">Get Started</button>
                    </form>
                </div>
            </div>
        </div>
    </section>

    <section class="home-index2">
        <div class="container">
            <div class="home-index2__panel">
                <div class="home-index2__media">
                    <img src="/assets/images/index-sec-img2.png" alt="Books across print, tablet, phone, and e-reader">
                </div>
                <div class="home-index2__content">
                    <h2 class="home-index2__title">Professional Book Publishing for Every Genre and Every Author</h2>
                    <p class="home-index2__text">We work with authors across fiction, nonfiction, memoir, business, and children&rsquo;s books, matching each manuscript with editors, designers, and marketers who understand its genre. Every author&rsquo;s voice is different, and every book deserves a publishing plan built around it, not a template stretched to fit.</p>
                    <div class="home-index2__actions">
                        <a href="tel:+18885304398" class="home-index2__call">Make a Call</a>
                        <a href="javascript:;" class="home-index2__chat" onclick="setButtonURL();" role="button">
                            <span>Live Chat</span>
                            <span class="home-index2__chat-icon" aria-hidden="true">
                                <img src="/assets/images/live-chat-icon.png" alt="">
                            </span>
                        </a>
                    </div>
                </div>
            </div>
        </div>
    </section>

    <section class="home-index3">
        <div class="container">
            <div class="home-index3__head">
                <p class="home-index3__eyebrow">RANKED #1 PUBLISHING SERVICES</p>
                <h2 class="home-index3__title">Everything Your Manuscript Needs to Become a Book</h2>
                <p class="home-index3__desc">Publishing a book involves more moving parts than most first-time authors expect: editing, design, formatting, and getting the finished product in front of readers. BES Publisher brings every one of those services together under one roof, so you&rsquo;re working with a single team instead of juggling freelancers.</p>
            </div>

            <div class="home-index3__list">
                <article class="service-card service-card--blue">
                    <div class="service-card__icon">
                        <img src="/assets/images/service-icon1.png" alt="">
                    </div>
                    <span class="service-card__divider" aria-hidden="true"></span>
                    <div class="service-card__body">
                        <h3 class="service-card__title">Book Editing &amp; Proofreading</h3>
                        <p class="service-card__text">Our editors review your manuscript line by line for grammar, punctuation, pacing, and clarity, then proofread the final draft so nothing slips through before it reaches print or digital shelves.</p>
                    </div>
                </article>

                <article class="service-card service-card--dark service-card--right">
                    <div class="service-card__body">
                        <h3 class="service-card__title">Ghostwriting</h3>
                        <p class="service-card__text">If you have a story to tell but not the time or writing background to draft it yourself, our ghostwriters interview you, study your voice, and write the manuscript on your behalf with full ownership rights transferring to you.</p>
                    </div>
                    <span class="service-card__divider" aria-hidden="true"></span>
                    <div class="service-card__icon">
                        <img src="/assets/images/service-icon2.png" alt="">
                    </div>
                </article>

                <article class="service-card service-card--blue">
                    <div class="service-card__icon">
                        <img src="/assets/images/service-icon3.png" alt="">
                    </div>
                    <span class="service-card__divider" aria-hidden="true"></span>
                    <div class="service-card__body">
                        <h3 class="service-card__title">Book Formatting</h3>
                        <p class="service-card__text">We format your manuscript to meet the technical specifications of Amazon KDP, IngramSpark, and other print and eBook platforms, covering interior layout, margins, chapter breaks, and front/back matter.</p>
                    </div>
                </article>

                <article class="service-card service-card--dark service-card--right">
                    <div class="service-card__body">
                        <h3 class="service-card__title">Book Cover Design</h3>
                        <p class="service-card__text">Your cover is often the first and sometimes the only impression a reader gets before deciding to buy. Our designers build covers that reflect your genre and stand out in a crowded marketplace, in print and thumbnail size alike.</p>
                    </div>
                    <span class="service-card__divider" aria-hidden="true"></span>
                    <div class="service-card__icon">
                        <img src="/assets/images/service-icon4.png" alt="">
                    </div>
                </article>
            </div>

            <div class="home-index3__actions">
                <a href="javascript:;" class="home-index3__chat" onclick="setButtonURL();" role="button">
                    <span>Live Chat</span>
                    <span class="home-index3__chat-icon" aria-hidden="true">
                        <img src="/assets/images/live-chat-icon.png" alt="">
                    </span>
                </a>
                <a href="tel:+18885304398" class="home-index3__call">Make a Call</a>
            </div>
        </div>
    </section>

    <section class="home-index4">
        <div class="container">
            <div class="home-index4__panel">
                <div class="home-index4__head">
                    <p class="home-index4__eyebrow">RANKED #1 WHY CHOOSE US</p>
                    <h2 class="home-index4__title">Why BES Publisher Is a Complete Self-Publishing Company</h2>
                    <p class="home-index4__desc">BES Publisher provides everything authors need under one roof, from editing and design to publishing, distribution, and marketing. With expert guidance, transparent support, and 100% ownership, we simplify every step of your publishing journey.</p>
                </div>

                <div class="home-index4__body">
                    <div class="home-index4__col home-index4__col--left">
                        <article class="why-item why-item--left">
                            <div class="why-item__content">
                                <h3 class="why-item__title">01. Book Writing</h3>
                                <p class="why-item__text">Need help translating your idea into a manuscript? Our writing team works from your notes, outline, or recorded interviews to produce a professionally structured draft, ready for editing.</p>
                                <a href="#" class="why-item__link" data-bs-toggle="modal" data-bs-target="#getStartedModal" role="button">Read More <span><i class="fa-solid fa-arrow-right"></i></span></a>
                            </div>
                            <div class="why-item__icon">
                                <img src="/assets/images/index4-icon1.png" alt="">
                            </div>
                        </article>

                        <article class="why-item why-item--left">
                            <div class="why-item__content">
                                <h3 class="why-item__title">02. Cover Design</h3>
                                <p class="why-item__text">Cut through the noise with a cover that signals genre and quality at a glance. Every design includes revisions until it matches your vision.</p>
                                <a href="#" class="why-item__link" data-bs-toggle="modal" data-bs-target="#getStartedModal" role="button">Read More <span><i class="fa-solid fa-arrow-right"></i></span></a>
                            </div>
                            <div class="why-item__icon">
                                <img src="/assets/images/index4-icon2.png" alt="">
                            </div>
                        </article>
                    </div>

                    <div class="home-index4__center">
                        <img src="/assets/images/index-center-img4.png" alt="BES Publisher">
                    </div>

                    <div class="home-index4__col home-index4__col--right">
                        <article class="why-item why-item--right">
                            <div class="why-item__icon">
                                <img src="/assets/images/index4-icon3.png" alt="">
                            </div>
                            <div class="why-item__content">
                                <h3 class="why-item__title">03. Distribution</h3>
                                <p class="why-item__text">Once your book is ready, we prepare it for the retailers and platforms that match your goals from Amazon and Barnes &amp; Noble to wider print distribution, so readers can actually find and buy it.</p>
                                <a href="#" class="why-item__link" data-bs-toggle="modal" data-bs-target="#getStartedModal" role="button">Read More <span><i class="fa-solid fa-arrow-right"></i></span></a>
                            </div>
                        </article>

                        <article class="why-item why-item--right">
                            <div class="why-item__icon">
                                <img src="/assets/images/index4-icon4.png" alt="">
                            </div>
                            <div class="why-item__content">
                                <h3 class="why-item__title">04. Audiobook</h3>
                                <p class="why-item__text">Audio has become one of the fastest-growing ways readers consume books. We handle narration and production so your title reaches listeners as well as readers.</p>
                                <a href="#" class="why-item__link" data-bs-toggle="modal" data-bs-target="#getStartedModal" role="button">Read More <span><i class="fa-solid fa-arrow-right"></i></span></a>
                            </div>
                        </article>
                    </div>
                </div>

                <div class="home-index4__actions">
                    <a href="javascript:;" class="home-index4__chat" onclick="setButtonURL();" role="button">
                        <span>Live Chat</span>
                        <span class="home-index4__chat-icon" aria-hidden="true">
                            <img src="/assets/images/live-chat-icon.png" alt="">
                        </span>
                    </a>
                    <a href="tel:+18885304398" class="home-index4__call">Make a Call</a>
                </div>
            </div>
        </div>
    </section>

    <section class="index-section-5">
        <div class="container">
            <div class="index-sec5__content">
                <div class="index-sec5__header text-center">
                    <p class="index-sec5__eyebrow">RANKED #1 HOW WE WORK</p>
                    <h2 class="index-sec5__title" id="index-sec5-title">What Working With Us Actually Looks Like</h2>
                    <p class="index-sec5__intro">We believe authors deserve communication that feels human, guidance that makes sense, and a team that shows up when they say they will. Here&rsquo;s exactly what happens after you reach out, step by step, with no surprise fees or vague timelines along the way.</p>
                </div>

                <div class="index-sec5__roadmap">
                    <img src="/assets/images/border-arrow1.webp" alt="" class="index-sec5__line index-sec5__line--12" width="476" height="111" aria-hidden="true">
                    <img src="/assets/images/border-arrow2.webp" alt="" class="index-sec5__line index-sec5__line--23" width="496" height="111" aria-hidden="true">
                    <img src="/assets/images/border-arrow1.webp" alt="" class="index-sec5__line index-sec5__line--34" width="476" height="111" aria-hidden="true">

                    <div class="index-sec5__grid">
                        <article class="index-sec5__card">
                            <div class="index-sec5__badge">
                                <span class="index-sec5__badge-step">STEP 01</span>
                            </div>
                            <div class="index-sec5__card-body">
                                <h3 class="index-sec5__card-title">INITIAL CONSULTATION</h3>
                                <p class="index-sec5__card-text">We start with a conversation about your manuscript, your goals, and your timeline. This is where we figure out which services you actually need, not a package sold to everyone regardless of their book.</p>
                            </div>
                        </article>

                        <article class="index-sec5__card">
                            <div class="index-sec5__badge">
                                <span class="index-sec5__badge-step">STEP 02</span>
                            </div>
                            <div class="index-sec5__card-body">
                                <h3 class="index-sec5__card-title">AGREEMENT AND CONFIRMATION</h3>
                                <p class="index-sec5__card-text">Once we&rsquo;ve scoped the project, you&rsquo;ll receive a written agreement covering services, pricing, timeline, and rights ownership, so everything is clear before any work begins.</p>
                            </div>
                        </article>

                        <article class="index-sec5__card">
                            <div class="index-sec5__badge">
                                <span class="index-sec5__badge-step">STEP 03</span>
                            </div>
                            <div class="index-sec5__card-body">
                                <h3 class="index-sec5__card-title">ONBOARDING &amp; TEAM INTRODUCTION</h3>
                                <p class="index-sec5__card-text">You&rsquo;re introduced to the editor, designer, and project manager assigned to your book. From here on, you have a direct point of contact instead of a support ticket queue.</p>
                            </div>
                        </article>

                        <article class="index-sec5__card">
                            <div class="index-sec5__badge">
                                <span class="index-sec5__badge-step">STEP 04</span>
                            </div>
                            <div class="index-sec5__card-body">
                                <h3 class="index-sec5__card-title">FINAL INTRODUCTION</h3>
                                <p class="index-sec5__card-text">Once editing, design, and formatting are complete, we walk you through the finished files, confirm distribution details, and prepare your book for launch.</p>
                            </div>
                        </article>
                    </div>
                </div>
            </div>
        </div>
        <div class="index-sec5__heading-bottom" aria-hidden="true">
            <img src="/assets/images/index5-heading-img.webp" alt="" class="index-sec5__heading-bottom-img img-fluid" loading="lazy" decoding="async">
        </div>
    </section>

    <section class="index-section-6">
        <div class="container">
            <div class="index-sec6__head">
                <p class="index-sec6__eyebrow">RANKED #1 WHY CHOOSE US</p>
                <h2 class="index-sec6__title">Explore the Success Stories We&rsquo;ve Created</h2>
                <p class="index-sec6__desc">Every cover, layout, and finished book in this gallery represents an author who started with a manuscript and finished with a published book. Browse our recent work to see the range of genres and styles we design for.</p>
            </div>

            <div class="index-sec6__wrap">
                <div class="swiper index-sec6__swiper">
                    <div class="swiper-wrapper">
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/1.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/2.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/3.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/4.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/5.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/6.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/7.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/8.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/9.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/10.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/11.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/12.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/13.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/14.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/15.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/16.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/17.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/18.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/19.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/20.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/21.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/22.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/23.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/24.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                        <div class="swiper-slide"><img src="/assets/images/portfolio/optimized/25.jpg" alt="Portfolio book" loading="lazy" decoding="async"></div>
                    </div>
                </div>
                <button type="button" class="index-sec6__nav index-sec6__nav--prev" aria-label="Previous"></button>
                <button type="button" class="index-sec6__nav index-sec6__nav--next" aria-label="Next"></button>
            </div>
        </div>
    </section>

    <section class="index-section-7">
        <div class="container">
            <div class="index-sec7__head">
                <p class="index-sec7__eyebrow">RANKED #1 TESTOMONIALS</p>
                <h2 class="index-sec7__title">What Authors Say After Publishing With Us</h2>
                <p class="index-sec7__desc">At BES Publisher, we transform author ideas into professionally crafted books designed, published, and ready to inspire the world.</p>
            </div>

            <div class="index-sec7__body">
                <div class="index-sec7__dots"></div>

                <div class="index-sec7__stage">
                    <span class="index-sec7__stack index-sec7__stack--3" aria-hidden="true"></span>
                    <span class="index-sec7__stack index-sec7__stack--2" aria-hidden="true"></span>
                    <span class="index-sec7__stack index-sec7__stack--1" aria-hidden="true"></span>

                    <div class="swiper index-sec7__swiper">
                        <div class="swiper-wrapper">
                            <div class="swiper-slide">
                                <article class="testi-card">
                                    <div class="testi-card__top">
                                        <span class="testi-card__avatar" aria-hidden="true">R</span>
                                        <div>
                                            <h3 class="testi-card__name">Rachel M.</h3>
                                            <p class="testi-card__role">Nonfiction Author</p>
                                        </div>
                                    </div>
                                    <p class="testi-card__text">I&rsquo;d tried formatting my manuscript myself for weeks before I gave up and reached out to BES Publisher. Their team caught spacing issues and chapter break problems I never would have noticed. My book looked genuinely professional on Amazon within three weeks.</p>
                                    <div class="testi-card__bottom">
                                        <div class="testi-card__stars" aria-label="5 of 5 stars">
                                            <i class="fa-solid fa-star is-on"></i>
                                            <i class="fa-solid fa-star is-on"></i>
                                            <i class="fa-solid fa-star is-on"></i>
                                            <i class="fa-solid fa-star is-on"></i>
                                            <i class="fa-solid fa-star is-on"></i>
                                        </div>
                                        <span class="testi-card__quote" aria-hidden="true">
                                            <i class="fa-solid fa-quote-right"></i>
                                        </span>
                                    </div>
                                </article>
                            </div>

                            <div class="swiper-slide">
                                <article class="testi-card">
                                    <div class="testi-card__top">
                                        <span class="testi-card__avatar testi-card__avatar--2" aria-hidden="true">M</span>
                                        <div>
                                            <h3 class="testi-card__name">Marcus T.</h3>
                                            <p class="testi-card__role">Memoir Author</p>
                                        </div>
                                    </div>
                                    <p class="testi-card__text">I had a story to tell but no confidence in my writing. The ghostwriter they paired me with sat through four interview calls and turned my rambling voice memos into a manuscript that actually sounds like me. Worth every dollar.</p>
                                    <div class="testi-card__bottom">
                                        <div class="testi-card__stars" aria-label="5 of 5 stars">
                                            <i class="fa-solid fa-star is-on"></i>
                                            <i class="fa-solid fa-star is-on"></i>
                                            <i class="fa-solid fa-star is-on"></i>
                                            <i class="fa-solid fa-star is-on"></i>
                                            <i class="fa-solid fa-star is-on"></i>
                                        </div>
                                        <span class="testi-card__quote" aria-hidden="true">
                                            <i class="fa-solid fa-quote-right"></i>
                                        </span>
                                    </div>
                                </article>
                            </div>

                            <div class="swiper-slide">
                                <article class="testi-card">
                                    <div class="testi-card__top">
                                        <span class="testi-card__avatar testi-card__avatar--3" aria-hidden="true">P</span>
                                        <div>
                                            <h3 class="testi-card__name">Priya S.</h3>
                                            <p class="testi-card__role">Fantasy Author</p>
                                        </div>
                                    </div>
                                    <p class="testi-card__text">Cover design was the reason I signed up, and it delivered; three concepts to choose from and two rounds of revisions included. My only note is the timeline ran about a week longer than quoted, but the team communicated the delay early.</p>
                                    <div class="testi-card__bottom">
                                        <div class="testi-card__stars" aria-label="4 of 5 stars">
                                            <i class="fa-solid fa-star is-on"></i>
                                            <i class="fa-solid fa-star is-on"></i>
                                            <i class="fa-solid fa-star is-on"></i>
                                            <i class="fa-solid fa-star is-on"></i>
                                            <i class="fa-solid fa-star"></i>
                                        </div>
                                        <span class="testi-card__quote" aria-hidden="true">
                                            <i class="fa-solid fa-quote-right"></i>
                                        </span>
                                    </div>
                                </article>
                            </div>

                            <div class="swiper-slide">
                                <article class="testi-card">
                                    <div class="testi-card__top">
                                        <span class="testi-card__avatar" aria-hidden="true">D</span>
                                        <div>
                                            <h3 class="testi-card__name">David K.</h3>
                                            <p class="testi-card__role">Business Author</p>
                                        </div>
                                    </div>
                                    <p class="testi-card__text">What I appreciated most was having one project manager the entire time instead of bouncing between departments. Editing, formatting, and distribution setup all happened without me having to chase anyone down.</p>
                                    <div class="testi-card__bottom">
                                        <div class="testi-card__stars" aria-label="5 of 5 stars">
                                            <i class="fa-solid fa-star is-on"></i>
                                            <i class="fa-solid fa-star is-on"></i>
                                            <i class="fa-solid fa-star is-on"></i>
                                            <i class="fa-solid fa-star is-on"></i>
                                            <i class="fa-solid fa-star is-on"></i>
                                        </div>
                                        <span class="testi-card__quote" aria-hidden="true">
                                            <i class="fa-solid fa-quote-right"></i>
                                        </span>
                                    </div>
                                </article>
                            </div>

                            <div class="swiper-slide">
                                <article class="testi-card">
                                    <div class="testi-card__top">
                                        <span class="testi-card__avatar testi-card__avatar--2" aria-hidden="true">A</span>
                                        <div>
                                            <h3 class="testi-card__name">Angela R.</h3>
                                            <p class="testi-card__role">Romance Author</p>
                                        </div>
                                    </div>
                                    <p class="testi-card__text">Second book with BES Publisher and it was even smoother than the first. They already understood my genre and audience, so onboarding took half the time. Distribution to IngramSpark went live faster than expected too.</p>
                                    <div class="testi-card__bottom">
                                        <div class="testi-card__stars" aria-label="5 of 5 stars">
                                            <i class="fa-solid fa-star is-on"></i>
                                            <i class="fa-solid fa-star is-on"></i>
                                            <i class="fa-solid fa-star is-on"></i>
                                            <i class="fa-solid fa-star is-on"></i>
                                            <i class="fa-solid fa-star is-on"></i>
                                        </div>
                                        <span class="testi-card__quote" aria-hidden="true">
                                            <i class="fa-solid fa-quote-right"></i>
                                        </span>
                                    </div>
                                </article>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="index-sec7__arrows">
                    <button type="button" class="index-sec7__btn index-sec7__btn--up" aria-label="Previous testimonial"></button>
                    <button type="button" class="index-sec7__btn index-sec7__btn--down" aria-label="Next testimonial"></button>
                </div>
            </div>
        </div>
    </section>

    <section class="index-section-8">
        <div class="container">
            <div class="index-sec8__panel">
                <div class="index-sec8__head">
                    <p class="index-sec8__eyebrow">RANKED #1 FAQ&rsquo;S</p>
                    <h2 class="index-sec8__title">Questions Authors Ask Before Getting Started</h2>
                    <p class="index-sec8__desc">Clear answers to the questions authors ask most before starting their publishing journey with BES Publisher.</p>
                </div>

                <div class="index-sec8__body">
                    <div class="index-sec8__faq">
                        <div class="accordion index-sec8__accordion" id="faqAccordion">
                            <div class="accordion-item faq-item">
                                <h3 class="accordion-header" id="faqHeading1">
                                    <button class="accordion-button" type="button" data-bs-toggle="collapse" data-bs-target="#faqCollapse1" aria-expanded="true" aria-controls="faqCollapse1">
                                        <span class="faq-item__text">What&rsquo;s the difference between self-publishing and working with a book publishing company like BES Publisher?</span>
                                        <span class="faq-item__icon" aria-hidden="true"></span>
                                    </button>
                                </h3>
                                <div id="faqCollapse1" class="accordion-collapse collapse show" aria-labelledby="faqHeading1" data-bs-parent="#faqAccordion">
                                    <div class="accordion-body">
                                    Self-publishing on your own means handling editing, design, formatting, and distribution yourself or hiring freelancers individually. Working with a book publishing company puts all of those services under one coordinated team, while you still retain full ownership and royalties on your book, you&rsquo;re not signing away rights the way you would with a traditional publisher.
                                    </div>
                                </div>
                            </div>

                            <div class="accordion-item faq-item">
                                <h3 class="accordion-header" id="faqHeading2">
                                    <button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#faqCollapse2" aria-expanded="false" aria-controls="faqCollapse2">
                                        <span class="faq-item__text">Is it legal to hire a ghostwriter for my book?</span>
                                        <span class="faq-item__icon" aria-hidden="true"></span>
                                    </button>
                                </h3>
                                <div id="faqCollapse2" class="accordion-collapse collapse" aria-labelledby="faqHeading2" data-bs-parent="#faqAccordion">
                                    <div class="accordion-body">
                                    Yes. Ghostwriting is a standard, legal practice in the publishing industry, generally treated as a &ldquo;work made for hire&rdquo; under U.S. copyright law. A clear written agreement should confirm that full ownership and copyright of the finished manuscript transfer to you once the work is delivered.
                                    </div>
                                </div>
                            </div>

                            <div class="accordion-item faq-item">
                                <h3 class="accordion-header" id="faqHeading3">
                                    <button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#faqCollapse3" aria-expanded="false" aria-controls="faqCollapse3">
                                        <span class="faq-item__text">How much does it cost to publish a book with BES Publisher?</span>
                                        <span class="faq-item__icon" aria-hidden="true"></span>
                                    </button>
                                </h3>
                                <div id="faqCollapse3" class="accordion-collapse collapse" aria-labelledby="faqHeading3" data-bs-parent="#faqAccordion">
                                    <div class="accordion-body">
                                    Costs vary based on which services you need; editing, ghostwriting, formatting, cover design, and distribution can each be selected individually or combined into a package. We provide a specific quote after reviewing your manuscript and goals during the initial consultation.
                                    </div>
                                </div>
                            </div>

                            <div class="accordion-item faq-item">
                                <h3 class="accordion-header" id="faqHeading4">
                                    <button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#faqCollapse4" aria-expanded="false" aria-controls="faqCollapse4">
                                        <span class="faq-item__text">Why should I hire a professional book publisher instead of doing everything myself?</span>
                                        <span class="faq-item__icon" aria-hidden="true"></span>
                                    </button>
                                </h3>
                                <div id="faqCollapse4" class="accordion-collapse collapse" aria-labelledby="faqHeading4" data-bs-parent="#faqAccordion">
                                    <div class="accordion-body">
                                    A professional team catches issues a first-time self-publisher often misses, inconsistent formatting, weak cover design, or distribution mistakes that keep a book off major platforms. Hiring specialists lets you focus on writing while people who do this daily handle production and technical requirements.
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <aside class="index-sec8__card">
                        <span class="index-sec8__card-icon" aria-hidden="true">
                            <i class="fa-regular fa-face-smile"></i>
                        </span>
                        <h3 class="index-sec8__card-title">Have Questions? We&rsquo;re Here to Help</h3>
                        <p class="index-sec8__card-text">Fill out the form and let our representative get back to you with any exclusive promotional and pricing details.</p>
                        <a href="#" class="index-sec8__card-btn" data-bs-toggle="modal" data-bs-target="#getStartedModal" role="button">Get Started</a>
                    </aside>
                </div>
            </div>
        </div>
    </section>

    <section class="index-section-9">
        <div class="container">
            <div class="index-sec9__head">
                <p class="index-sec9__eyebrow">RANKED #1 Get In touch With US</p>
                <h2 class="index-sec9__title">Talk to a Publishing Specialist Today</h2>
                <p class="index-sec9__desc">Whether you&rsquo;re just getting started or ready to publish, our specialists are here to answer your questions, discuss your goals, and help you choose the right path forward.</p>
            </div>

            <form class="index-sec9__form" action="/leads/" method="POST">
                <div class="index-sec9__row">
                    <label class="index-sec9__field">
                        <span class="index-sec9__label">Your Name</span>
                        <input type="text" name="name" required>
                    </label>
                    <label class="index-sec9__field">
                        <span class="index-sec9__label">Email Address</span>
                        <input type="email" name="email" required>
                    </label>
                    <label class="index-sec9__field">
                        <span class="index-sec9__label">Phone Number (optional)</span>
                        <input type="tel" name="phone">
                    </label>
                </div>

                <label class="index-sec9__field index-sec9__field--message">
                    <span class="index-sec9__label">Message</span>
                    <textarea name="brief" rows="2" required></textarea>
                </label>

                <button type="submit" class="index-sec9__submit">
                    <span class="index-sec9__submit-text">Leave us a Message</span>
                    <span class="index-sec9__submit-icon" aria-hidden="true">
                        <img src="/assets/images/get-start-icon.png" alt="">
                    </span>
                </button>
            </form>
        </div>
    </section>

    <?php include(__DIR__ . '/../includes/footer.php'); ?>
</body>
</html>
