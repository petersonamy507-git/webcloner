$(document).ready(function() {
    var t, e = jQuery;
    AOS.init(),
    AOS.init({
        disable: "mobile"
    }),
    e(".self-publishing-slider").owlCarousel({
        loop: !0,
        nav: !0,
        dots: !0,
        margin: 25,
        responsiveClass: !0,
        autoplay: !0,
        autoplayTimeout: 8e3,
        autoplaySpeed: 800,
        navText: ["<i class='fas fa-arrow-left'></i>", "<i class='fas fa-arrow-right'></i>"],
        responsive: {
            0: {
                items: 1
            },
            600: {
                items: 2
            },
            1e3: {
                items: 3
            },
            360: {
                items: 1
            }
        }
    }),
    e(".testmonial-slider").owlCarousel({
        loop: !0,
        nav: !0,
        dots: !0,
        margin: 15,
        responsiveClass: !0,
        autoplay: !0,
        autoplayTimeout: 8e3,
        autoplaySpeed: 800,
        navText: ["<i class='fas fa-arrow-left'></i>", "<i class='fas fa-arrow-right'></i>"],
        responsive: {
            0: {
                items: 1
            },
            600: {
                items: 2
            },
            1e3: {
                items: 3
            },
            360: {
                items: 1
            }
        }
    }),
    e(".monial-videos").owlCarousel({
        loop: !0,
        nav: !0,
        dots: !0,
        margin: 15,
        responsiveClass: !0,
        autoplay: !0,
        autoplayTimeout: 9e3,
        autoplaySpeed: 800,
        navText: ["<i class='fas fa-arrow-left'></i>", "<i class='fas fa-arrow-right'></i>"],
        responsive: {
            0: {
                items: 1
            },
            600: {
                items: 2
            },
            1e3: {
                items: 3
            },
            360: {
                items: 1
            }
        }
    }),
    e(".port-slider-one").owlCarousel({
        loop: !0,
        nav: !1,
        stopOnHover: !1,
        autoplayHoverPause: !1,
        dots: !1,
        margin: 20,
        responsiveClass: !0,
        autoplay: !0,
        autoplayTimeout: 2e3,
        autoplaySpeed: 800,
        responsive: {
            0: {
                items: 1
            },
            600: {
                items: 4
            },
            1e3: {
                items: 6
            },
            360: {
                items: 2
            }
        }
    }),
    e(".port-slider-two").owlCarousel({
        loop: !0,
        nav: !1,
        rtl: !0,
        stopOnHover: !1,
        autoplayHoverPause: !1,
        dots: !1,
        margin: 20,
        responsiveClass: !0,
        autoplay: !0,
        autoplayTimeout: 2e3,
        autoplaySpeed: 800,
        responsive: {
            0: {
                items: 1
            },
            600: {
                items: 4
            },
            1e3: {
                items: 6
            },
            360: {
                items: 2
            }
        }
    }),
    e(".counter-slider").owlCarousel({
        loop: !0,
        nav: false,
        dots: !0,
        responsiveClass: !0,
        responsive: {
            0: {
                items: 1
            },
            600: {
                items: 2
            },
            1e3: {
                items: 3
            },
            360: {
                items: 1
            }
        }
    }),
    e(".menu-btn").click(function() {
        e(".mobile-In").fadeIn(),
        e(".mobile-In").css("transform", "translateX(0px)")
    }),
    e(".close-btn").click(function() {
        e(".mobile-In").fadeOut(),
        e(".mobile-In").css("transform", "translateX(2000px)")
    });
    var a = e(".nav-bar").offset();
    function o() {
        e(document).scrollTop() > a.top ? e(".nav-bar").addClass("sticky-nav-bar") : e(".nav-bar").removeClass("sticky-nav-bar")
    }
    o(),
    e(window).scroll(function() {
        o()
    }),
    e("#mySwitch").on("change", function() {
        e(this).is(":checked") ? e("#mySection").show() : e("#mySection").hide()
    }),
    e("img").attr("alt", "<?php echo WEBSITE_NAME ?>"),
   
    e("#list-btn").click(function() {
        document.getElementById("list-btn").style.display = "none",
        document.getElementById("cross").style.display = "block",
        document.getElementById("menu-list").style.left = "0px"
    }),
    e("#cross").click(function() {
        document.getElementById("list-btn").style.display = "block",
        document.getElementById("cross").style.display = "none",
        document.getElementById("menu-list").style.left = "150%"
    });
    var s, l = e("#goto-top");
    e(window).scroll(function() {
        e(window).scrollTop() > 300 ? l.addClass("show") : l.removeClass("show")
    }),
    l.on("click", function(t) {
        t.preventDefault(),
        e("html, body").animate({
            scrollTop: 0
        }, "300")
    }),
    (s = jQuery).fn.countTo = function(t) {
        return t = t || {},
        s(this).each(function() {
            var e = s.extend({}, s.fn.countTo.defaults, {
                from: s(this).data("from"),
                to: s(this).data("to"),
                speed: s(this).data("speed"),
                refreshInterval: s(this).data("refresh-interval"),
                decimals: s(this).data("decimals")
            }, t)
              , a = Math.ceil(e.speed / e.refreshInterval)
              , o = (e.to - e.from) / a
              , l = this
              , i = s(this)
              , n = 0
              , r = e.from
              , c = i.data("countTo") || {};
            function d(t) {
                var a = e.formatter.call(l, t, e);
                i.text(a)
            }
            i.data("countTo", c),
            c.interval && clearInterval(c.interval),
            c.interval = setInterval(function t() {
                r += o,
                n++,
                d(r),
                "function" == typeof e.onUpdate && e.onUpdate.call(l, r),
                n >= a && (i.removeData("countTo"),
                clearInterval(c.interval),
                r = e.to,
                "function" == typeof e.onComplete && e.onComplete.call(l, r))
            }, e.refreshInterval),
            d(r)
        })
    }
    ,
    s.fn.countTo.defaults = {
        from: 0,
        to: 0,
        speed: 1e3,
        refreshInterval: 100,
        decimals: 0,
        formatter: function t(e, a) {
            return e.toFixed(a.decimals)
        },
        onUpdate: null,
        onComplete: null
    },
    jQuery(function(t) {
        function e(e) {
            var a = t(this);
            e = t.extend({}, e || {}, a.data("countToOptions") || {}),
            a.countTo(e)
        }
        t(".timer").each(e),
        t(window).scroll(function() {
           
        })
    }),
    e("[data-targetit]").on("click", function() {
        e(this).siblings().removeClass("current"),
        e(this).addClass("current");
        var t = e(this).data("targetit");
        e("." + t).siblings('[class^="tabs"]').removeClass("current"),
        e("." + t).addClass("current"),
        e(".slick-slider").slick("setPosition", 0)
    });
    var i = document.getElementsByClassName("accordion");
    for (t = 0; t < i.length; t++)
        i[t].addEventListener("click", function() {
            this.classList.toggle("active");
            var t = this.nextElementSibling;
            "block" === t.style.display ? t.style.display = "none" : t.style.display = "block"
        });
    function n(t) {
        $container.find(".hidden").removeClass("hidden");
        var a = iso.filteredItems.slice(t, iso.filteredItems.length).map(function(t) {
            return t.element
        });
        e(a).addClass("hidden"),
        $container.isotope("layout"),
        0 == a.length ? jQuery("#showMore").hide() : jQuery("#showMore").show()
    }
});
var path = window.location.href;
function init() {
    for (var t = document.getElementsByTagName("img"), e = 0; e < t.length; e++)
        t[e].getAttribute("data-src") && t[e].setAttribute("src", t[e].getAttribute("data-src"))
}
$("#menu-list .menu li a").each(function() {
    this.href === path && $(this).addClass("active")
}),
window.onload = init;
