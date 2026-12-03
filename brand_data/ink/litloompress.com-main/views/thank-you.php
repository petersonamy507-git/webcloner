<!DOCTYPE html>
<html lang="en-US">

<head>
    <meta name="viewport" content="width=device-width, initial-scale=1">

    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.0.2/dist/css/bootstrap.min.css" rel="stylesheet">

    <style>
        .global_button {
            margin: 30px 0 0 0;
        }

        .global_button a:hover {
            background: #000;
            color: #fff !important;
        }

        .global_button a {
            background: #1779e0;
            width: 200px;
            display: flex;
            justify-content: center;
            align-items: center;
            height: 55px;
            border-radius: 40px;
            margin: auto;
            color: #fff;
        }

        section.thanksyou_sec {
            background-image: url(../assets/images/banner-bg.webp);
            background-repeat: no-repeat;
            background-position: center;
            height: 94vh;
            display: flex;
            align-items: center;
            justify-content: center;
        }

        .banner-content {
            text-align: center;
            position: relative;
        }

        .banner-content h1 {
            font-size: 90px;
            line-height: 75px;
            text-transform: uppercase;
            font-weight: 700;
            color: #000;
            margin: 0 0 20px 0;
            position: relative;
        }

        .banner-content p {
            font-size: 39px;
            text-transform: uppercase;
            font-weight: 400;
            color: #000;
            line-height: 49px;
            position: relative;
            width: 90%;
            margin: auto !important;
        }

        .banner-content p span {
            font-weight: 400;
            position: relative;
        }


        @media only screen and (max-width: 1560px) {

            .banner-content h1 {
                font-size: 80px;
                line-height: 80px;
            }

            .banner-content p {
                line-height: 50px;
                font-size: 40px;
                width: 80%;
                margin: auto;
            }

            section.thanksyou_sec {
                padding-top: 200px;
                overflow: hidden !important;
            }

        }

        @media only screen and (max-width: 767px) {

            section.thanksyou_sec {
                background-size: cover !important;
                padding: 0 !important;
            }

            .thanksyou_img img {
                margin: -20px 0 0 0;
                width: 90% !important;
            }


            .banner-content h1 {
                font-size: 50px !important;
                line-height: 60px !important;
            }

            .banner-content p {
                width: 100% !important;
                font-size: 20px !important;
                line-height: 30px;
            }

        }
    </style>


    <?php include('includes/head.php') ?>


    <title> Thankyou | Litloom Press</title>
    <meta name="description"
        content="From Amazon marketing services to social media marketing services and self-publishing book marketing, at Litloom Press, we do it all. Explore more. ">






</head>


<body>

    <?php include_once("includes/header.php") ?>

    <section class="thanksyou_sec">
        <div class="container">
            <div class="row">
                <div class="col-lg-12">
                    <div class="banner-content">
                        <img src="../assets/images/astros.webp" alt="">
                        <h4>hello changes</h4>
                        <h1>Thank you for your Response!</h1>
                        <p>Our Team of Experts will reach out to you soon</p>
                        <div class="global_button">
                            <a href="/">Back To Home</a>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </section>
    <!--====== Banner End ======-->

    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.0.2/dist/js/bootstrap.bundle.min.js"></script>

    <script id="ze-snippet" src="https://static.zdassets.com/ekr/snippet.js?key=6191bbd4-ac23-48ea-a8e6-f351ec47820f"> </script>

    <script>
        window.$zopim || function(a, d) {
                var b = $zopim = function(a) {
                        b._.push(a)
                    },
                    c = b.s = a.createElement(d);
                a = a.getElementsByTagName(d)[0];
                b.set = function(a) {
                    b.set._.push(a)
                };
                b._ = [];
                b.set._ = [];
                c.async = !0;
                c.setAttribute("charset", "utf-8");
                c.src = "";
                b.t = +new Date;
                c.type = "text/javascript";
                a.parentNode.insertBefore(c, a)
            }
            (document, "script");

        $zopim(function() {
            function a(a) {
                1 <= a && $zopim.livechat.window.show()
            }
            $zopim.livechat.setOnUnreadMsgs(a)
        });
    </script>

    <script>
        function setButtonURL() {
            $zopim.livechat.window.show();
        }

        function toggleChat() {
            $zopim.livechat.window.toggle();
        }
    </script>
    <script type="text/javascript">
        $(".chat").click((function() {
            $zopim.livechat.window.toggle();
        }))
    </script>


</body>

</html>