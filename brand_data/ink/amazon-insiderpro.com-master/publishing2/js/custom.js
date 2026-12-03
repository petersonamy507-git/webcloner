
AOS.init({ disable: window.innerWidth < 768});


$(window).scroll(function(){
    if ($(this).scrollTop() > 8100) {
       $('#colorchange').addClass('icon-color');
    } else {
       $('#colorchange').removeClass('icon-color');
    }
});
$("#entry-box_close").click(function () {
    $("#entry-popup").fadeOut();
}),
$(".popup-open").click(function () {
    $("#entry-popup").css("display", "flex").fadeIn();
}),
function popupFunc() {
  setTimeout(function () {
      $("#entry-popup").css("display", "flex").fadeIn();
  }, 3e4);
};

$('.popup-open').click(function(){
var priceText = $(this).parents('.package-box').find('.packg-price').text();
var titleText = $(this).parents('.package-box').find('.packg-hd').text();

$('#entry-popup input[name="price"]').val(priceText);
$('#entry-popup input[name="title"]').val(titleText);
    // $('#entry-popup').css('display', 'block');
})



// $('.testimonials-carousel').owlCarousel({
// loop:true,
// margin:20,
// nav:false,
// dots:true,
// responsive:{
// 	0:{
// 		items:1
// 	},
// 	600:{
// 		items:2
// 	},
// 	1000:{
// 		items:3
// 	}
// }
// })

// navbar-active

        $(window).width() <= 991 &&
        0 != ".our-process-slider".length &&
        ($(".our-process-slider").addClass("owl-carousel owl-theme"),
            $(".our-process-slider").owlCarousel
            ({
                loop: !0,
                margin: 0,
                nav: !1,
                dots: !0,
                autoplay: 0,
                autoplayHoverPause: !0,
                mouseDrag: !0,
                responsive: {0: {items: 1}, 320: {items: 1}, 482: {items: 1}, 577: {items: 2}, 992: {items: 2}}
            }));

              window.addEventListener('load', function() {

        setTimeout(function() {
            document.querySelector('.left').classList.add('rotate-left');
            document.querySelector('.right').classList.add('rotate-right');
        }, 5000);
    });

      window.addEventListener('load', () => {
    document.querySelectorAll('.braid1, .braid2, .braid3, .braid4').forEach(el => {
      el.style.animationPlayState = 'running';
    });
  });