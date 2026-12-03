<?php
$page_title = 'BES Publishers | Best Book Publisher For Self-Publishing Success';
$meta_description = 'BES Publishers helps authors publish, edit, and market books with expert publishing support.';
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include(__DIR__ . '/../includes/head.php'); ?>
</head>
<body>

    <section class="home-banner about-banner portfolio-banner-top">
        <?php include(__DIR__ . '/../includes/header.php'); ?>
        <div class="container home-banner__inner portfolio-banner">
            <div class="home-banner__content">
                <p class="home-banner__eyebrow">RANKED #1 PUBLISHING COMPANY</p>
                <h1 class="home-banner__title">Turning Manuscripts into Masterpieces One Book at a Time</h1>
                <p class="home-banner__text">At BES Publishers, we transform your ideas into professionally crafted books designed, published, and ready to inspire the world.</p>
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
        </div>
    </section>

    <section class="index-section-6 portfolio-section">
        <div class="container">
            <div class="index-sec6__head">
                <p class="index-sec6__eyebrow">RANKED #1 WHY CHOOSE US</p>
                <h2 class="index-sec6__title">Have A Look At What We Have Created So Far!</h2>
                <p class="index-sec6__desc">Whether you're looking to transform your ideas into words or need an expert to design your book, our best book publishers in USA are always there to help you.</p>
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

    <section class="index-section-9 portfolio-section9">
        <div class="container">
            <div class="index-sec9__head">
                <p class="index-sec9__eyebrow">RANKED #1 Get In touch With US</p>
                <h2 class="index-sec9__title">Get In Touch With Us. <span class="index-sec9__title-accent">We&rsquo;re Here To Assist You.</span></h2>
                <p class="index-sec9__desc">Fill out the form below and let our representative get back to you with exclusive promotions and discounts!</p>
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