<footer class="bes-footer">
    <div class="container">
        <div class="bes-footer__panel">
            <div class="bes-footer__top">
                <div class="bes-footer__cta">
                    <h2 class="bes-footer__cta-title">Ready to Publish Your Book?</h2>
                    <a href="tel:+18885304398" class="bes-footer__cta-btn">Book A Free Call</a>
                </div>

                <div class="bes-footer__quick">
                    <h3 class="bes-footer__heading bes-footer__heading--right">
                        <span>Quick Links</span>
                        <span class="bes-footer__heading-line" aria-hidden="true"></span>
                    </h3>
                    <ul class="bes-footer__list bes-footer__list--links">
                        <li><a href="/">Home</a></li>
                        <li><a href="/about/">About Us</a></li>
                        <li><a href="/services/">Our Pricing</a></li>
                        <li><a href="/portfolio/">Our Portfolio</a></li>
                        <li><a href="/contant-us/">Contact Us</a></li>
                    </ul>
                </div>
            </div>

            <div class="bes-footer__bottom">
                <div class="bes-footer__brand">
                    <h3 class="bes-footer__heading bes-footer__heading--left">
                        <span>Follow Us</span>
                        <span class="bes-footer__heading-line" aria-hidden="true"></span>
                    </h3>

                    <div class="bes-footer__social">
                        <a href="#" class="bes-footer__social-link" aria-label="Facebook">
                            <i class="fa-brands fa-facebook-f" aria-hidden="true"></i>
                        </a>
                        <a href="#" class="bes-footer__social-link" aria-label="Twitter">
                            <i class="fa-brands fa-twitter" aria-hidden="true"></i>
                        </a>
                        <a href="#" class="bes-footer__social-link" aria-label="LinkedIn">
                            <i class="fa-brands fa-linkedin-in" aria-hidden="true"></i>
                        </a>
                        <a href="#" class="bes-footer__social-link" aria-label="Instagram">
                            <i class="fa-brands fa-instagram" aria-hidden="true"></i>
                        </a>
                    </div>

                    <a href="/" class="bes-footer__logo">
                        <img src="/assets/images/footer-logo.png" alt="BES Publishers">
                    </a>

                    <p class="bes-footer__about">Partner with eBook Bes Publishers and turn your manuscript into a professionally published success story. Start your publishing journey with confidence and reach readers around the world.</p>
                </div>

                <div class="bes-footer__contact">
                    <h3 class="bes-footer__heading bes-footer__heading--right">
                        <span>Contact Us</span>
                        <span class="bes-footer__heading-line" aria-hidden="true"></span>
                    </h3>

                    <ul class="bes-footer__list bes-footer__list--contact">
                        <li>
                            <i class="fa-solid fa-location-dot" aria-hidden="true"></i>
                            <span>
                                <strong class="bes-footer__loc-name">United States</strong>
                                800 3rd Ave FRNT A, New York, NY 10022
                            </span>
                        </li>
                        <li>
                            <i class="fa-solid fa-location-dot" aria-hidden="true"></i>
                            <span>
                                San Francisco, CA 94105
                            </span>
                        </li>
                        <li>
                            <i class="fa-solid fa-location-dot" aria-hidden="true"></i>
                            <span>
                                <strong class="bes-footer__loc-name">Australia</strong>
                                152-158 St Georges Terrace, Perth WA 6000
                            </span>
                        </li>
                        <li>
                            <i class="fa-regular fa-envelope" aria-hidden="true"></i>
                            <a href="mailto:info@bes-publishers.com">info@bes-publishers.com</a>
                        </li>
                        <li>
                            <i class="fa-solid fa-phone" aria-hidden="true"></i>
                            <a href="tel:+18885304398">+1 888 530 4398</a>
                        </li>
                    </ul>

                    <div class="bes-footer__payment">
                        <img src="/assets/images/payment-logo.png" alt="Payment Method - VISA and Stripe" class="bes-footer__payment-img">
                    </div>
                </div>
            </div>

            <div class="bes-footer__bar">
                <span class="bes-footer__bar-mark" aria-hidden="true"></span>
                <p class="bes-footer__copyright">Copyright &copy; 2026 Bes Publishers All Rights Reserved.</p>
                <span class="bes-footer__bar-mark" aria-hidden="true"></span>
            </div>
        </div>
    </div>
</footer>

<?php
if (file_exists(__DIR__ . '/consultation-modal.php')) {
    include __DIR__ . '/consultation-modal.php';
}
?>

<!-- jQuery (Required for Slick Slider) -->
<script src="https://code.jquery.com/jquery-3.7.1.min.js" defer></script>

<!-- Bootstrap 5 JS Bundle -->
<script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js" defer></script>

<!-- Slick Slider JS -->
<script src="https://cdn.jsdelivr.net/npm/slick-carousel@1.8.1/slick/slick.min.js" defer></script>
<script src="https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js" defer></script>

<!-- GSAP + ScrollTrigger (before custom.js) -->
<script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js" defer></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js" defer></script>

<!-- custom js -->
<script src="/assets/js/custom.js" defer></script>


<!-- Start of  Zendesk Widget script -->
<script id="ze-snippet" src="https://static.zdassets.com/ekr/snippet.js?key=8b347c56-9de7-4087-939b-6a037a749469"> </script>
<!-- End of  Zendesk Widget script -->

<script>
zE(function() {
    $zopim.livechat.setOnUnreadMsgs(function(numUnread) {
        if (numUnread > 0 && !$zopim.livechat.window.getDisplay()) {
            $zopim.livechat.window.show();
        }
    })
});

function setButtonURL() {

    $zopim.livechat.window.show(); 

}

function toggleChat() {

    $zopim.livechat.window.show();

}
</script>

<script type="text/javascript">
zE(function() {
    zE.activate();
});
</script>
<!-- End of Zendesk Widget script -->


</body>

</html>
