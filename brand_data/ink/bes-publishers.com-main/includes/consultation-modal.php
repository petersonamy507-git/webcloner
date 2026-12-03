<div class="modal fade get-started-modal" id="getStartedModal" tabindex="-1" aria-labelledby="getStartedModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered get-started-modal__dialog">
        <div class="modal-content get-started-modal__content">
            <button type="button" class="get-started-modal__close" data-bs-dismiss="modal" aria-label="Close">
                <i class="fa-solid fa-xmark" aria-hidden="true"></i>
            </button>

            <aside class="get-started-modal__aside">
                <span class="get-started-modal__badge">50% OFF</span>
                <h2 class="get-started-modal__aside-title">Let&rsquo;s Publish Your Book Together</h2>
                <p class="get-started-modal__aside-text">Share a few details and our publishing experts will craft a plan tailored to your story.</p>

                <ul class="get-started-modal__benefits">
                    <li><i class="fa-solid fa-check" aria-hidden="true"></i> Free 1-on-1 consultation</li>
                    <li><i class="fa-solid fa-check" aria-hidden="true"></i> Dedicated project manager</li>
                    <li><i class="fa-solid fa-check" aria-hidden="true"></i> 100% ownership &amp; royalties</li>
                </ul>

                <div class="get-started-modal__aside-foot">
                    <span class="get-started-modal__aside-foot-icon"><i class="fa-solid fa-phone" aria-hidden="true"></i></span>
                    <a href="tel:+18885304398">+1 888 530 4398</a>
                </div>
            </aside>

            <div class="get-started-modal__main">
                <div class="get-started-modal__header">
                    <p class="get-started-modal__eyebrow">Limited Time Offer</p>
                    <h3 class="get-started-modal__title" id="getStartedModalLabel">Get Started Today</h3>
                    <p class="get-started-modal__desc">Fill out the form and our team will reach out to you shortly.</p>
                </div>

                <form class="get-started-modal__form" action="/leads/" method="POST">
                    <label class="get-started-modal__field">
                        <i class="fa-regular fa-user" aria-hidden="true"></i>
                        <input type="text" name="name" placeholder="Your Name*" required>
                    </label>
                    <label class="get-started-modal__field">
                        <i class="fa-regular fa-envelope" aria-hidden="true"></i>
                        <input type="email" name="email" placeholder="Email Address*" required>
                    </label>
                    <label class="get-started-modal__field">
                        <i class="fa-solid fa-phone" aria-hidden="true"></i>
                        <input type="tel" name="phone" placeholder="Phone Number*" required>
                    </label>
                    <label class="get-started-modal__field get-started-modal__field--message">
                        <i class="fa-regular fa-comment-dots" aria-hidden="true"></i>
                        <textarea name="brief" rows="3" placeholder="Tell us about your book*" required></textarea>
                    </label>

                    <button type="submit" class="get-started-modal__submit">
                        <span class="get-started-modal__submit-text">Get Started</span>
                        <span class="get-started-modal__submit-icon" aria-hidden="true">
                            <img src="/assets/images/get-start-icon.png" alt="">
                        </span>
                    </button>
                </form>
            </div>
        </div>
    </div>
</div>
