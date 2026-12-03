<?php
$page_title = 'Thank You | BES Publishers';
$meta_description = 'Thanks for contacting BES Publishers. Our team will get back to you shortly with details and next steps.';

$thankyou_message = 'Your submission has been received. Our team will get back to you shortly.';
if (isset($_REQUEST['successMsg']) && trim((string) $_REQUEST['successMsg']) !== '') {
    $thankyou_message = trim((string) $_REQUEST['successMsg']);
} elseif (isset($_REQUEST['thanksMsg']) && trim((string) $_REQUEST['thanksMsg']) !== '') {
    $thankyou_message = trim((string) $_REQUEST['thanksMsg']);
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <?php include(__DIR__ . '/../includes/head.php'); ?>
</head>
<body class="thankyou-page">

    <section class="thankyou-hero">
        <?php include(__DIR__ . '/../includes/header.php'); ?>
        <div class="container">
            <div class="thankyou-card">
                <span class="thankyou-card__icon" aria-hidden="true">
                    <i class="fa-solid fa-check"></i>
                </span>

                <h1 class="thankyou-card__title">Thank <span>You!</span></h1>
                <p class="thankyou-card__message"><?php echo htmlspecialchars($thankyou_message); ?></p>

                <div class="thankyou-card__actions">
                    <a href="/" class="thankyou-card__btn thankyou-card__btn--primary">Back to Home</a>
                </div>
            </div>
        </div>
    </section>

    <?php include(__DIR__ . '/../includes/footer.php'); ?>
</body>
</html>
