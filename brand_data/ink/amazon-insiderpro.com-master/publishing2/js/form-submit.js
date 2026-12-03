var scriptElement = document.currentScript,
  scriptSrc = scriptElement.src,
  filename = scriptSrc.split("/").pop(),
  parts = filename.split("brand=");
const BrandID = parts[1],
  notifications = document.querySelector(".design_notifications_toaster"),
  toastDetails = {
    timer: 3e3,
    success: { icon: "fa-circle-check" },
    error: { icon: "fa-circle-xmark" },
    warning: { icon: "fa-triangle-exclamation" },
    info: { icon: "fa-circle-info" },
  },
  removeToast = (e) => {
    e.classList.add("hide"),
      e.timeoutId && clearTimeout(e.timeoutId),
      setTimeout(() => e.remove(), 3e3);
  },
  createToast = (e, a) => {
    let { icon: i, text: t } = toastDetails[e],
      r = document.createElement("li");
    (r.className = `toast ${e}`),
      (r.innerHTML = `<div class="column">
                         <i class="fa-solid ${i}"></i>
                         <span>${a}</span>
                      </div>
                      <i class="fa-solid fa-xmark" onclick="removeToast(this.parentElement)"></i>`),
      (r.timeoutId = setTimeout(() => removeToast(r), toastDetails.timer));
  };
$(document).ready(function () {
  jQuery.validator.addMethod(
    "lettersonly",
    function (e, a) {
      return this.optional(a) || /^[a-zA-Z\s]+$/i.test(e);
    },
    "Invalid Value"
  );
}),
  $(document).ready(function () {
    $(".form_submission").each(function () {
      $(this).validate({
        rules: {
          name: { required: !0, lettersonly: !0 },
          email: { email: !0, required: !0 },
          phone: { required: !0 },
          message: { required: !0 },
        },
        submitHandler: function (e) {
          var a = {},
            i = $(e).find("[data-name]");
          if (0 !== i.length)
            for (var t = 0; t < i.length; t++)
              a[$(i[t]).attr("data-name")] = $(i[t]).val();
          console.log(e), $(e).find(".loader").show();
          var r = $(e).find('[name="name"]').val(),
            o = $(e).find('[name="email"]').val(),
            n = $(e).find('[name="phone"]').val(),
            ipaddress = $(".ipaddress").val(),
            s = $(e).find('[name="message"]').val(),
            l = window.location.href,
            c = window.location.origin,
            d = $(e).find('[name="subject"]').val();
          (so = window.location.href),
            (lead_url = window.location.origin),
            (value = $(e).find('[name="price"]').val()),
            (pt = $(e).find('[name="pkgtitle"]').val()),
            (pc = $(e).find('[name="pkgctgry"]').val()),
            (title = $(e).find('[name="title"]').val()),
            (tk = "9" + Math.floor(9999999999 * Math.random() + 1e9));

          var manuscriptready = $(e).find('[name="manuscriptready"]').val();
          var publishedbefore = $(e).find('[name="publishedbefore"]').val();
          var planonpublishing = $(e).find('[name="planonpublishing"]').val();
          var services_detail = $(e).find('[name="services"]').val();

          // var manuscriptready = $(e).find('[name="manuscriptready"]').val();

          var services = $('[name="services[]"]:checked')
            .map(function () {
              return $(this).val();
            })
            .get();

          var m = window.location.origin;
          f = m + "/";
          // u = {
          //   manuscriptready,
          //   publishedbefore,
          //   planonpublishing,
          //   services: services.join(", "),
          //   name: r,
          //   email: o,
          //   phone: n,
          //   message: s,
          //   url: l,
          //   domain: c,
          //   details: title,
          //   subject: d,
          //   source: so,
          //   lead_url,
          //   ipaddress,
          //   optional: a,
          //   value,
          //   randomnum: tk,
          // };

          var formData = new FormData();
          if (Array.isArray(services)) {
            services = services.join(", ");
          }

          // console.log("services____services", services);

          // Append standard fields
          formData.append("manuscriptready", manuscriptready);
          formData.append("publishedbefore", publishedbefore);
          formData.append("planonpublishing", planonpublishing);
          formData.append("services", services);
          formData.append("services_detail", services_detail);
          formData.append("name", r);
          formData.append("email", o);
          formData.append("phone", n);
          formData.append("message", s);
          formData.append("url", l);
          formData.append("domain", c);
          formData.append("details", title);
          formData.append("subject", d);
          formData.append("source", so);
          formData.append("lead_url", lead_url);
          formData.append("ipaddress", ipaddress);
          formData.append("optional", JSON.stringify(a)); // if optional is an object
          formData.append("value", value);
          formData.append("randomnum", tk);

          // Append files
          // var files = $(e).find('[name="file[]"]')[0]?.files;
          // console.log("files selected", files);
          // formData.append("file[]", files);
          // if (files && files.length) {
          // for (var j = 0; j < files.length; j++) {
          // formData.append("file[]", files[j]);
          // }
          // }

          var filesInput = $(e).find('[name="file[]"]')[0];
          console.log("files input:", filesInput);
          console.log("selected files:", filesInput?.files);

          if (filesInput && filesInput.files.length) {
            for (var j = 0; j < filesInput.files.length; j++) {
              console.log(`Appending file ${j}:`, filesInput.files[j]);
              formData.append("file[]", filesInput.files[j]);
            }
          } else {
            console.warn("No files selected.");
          }

          console.log("pc", pc);
          console.log("formData_", formData);
          // return false;
          $.ajax({
            type: "POST",
            url: m + "/form/submit.php?brand_key=" + BrandID,
            // data: u,
            data: formData,
            dataType: "json",
            contentType: false,
            processData: false,
            success: function (e) {
              var a = e;
              console.log("typeof___", typeof a),
                console.log("response_direct___", a),
                "object" == typeof a &&
                  (console.log("response__", a),
                  a.data?.id > 0
                    ? ($(".loader").hide(),
                      $(".form_submission").trigger("reset"),
                      createToast(
                        "success",
                        "Thank you for filling out your information!"
                      ),
                      setTimeout(function () {
                        var params = new URLSearchParams({
                          name: r,
                          email: o,
                          phone: n,
                          value: value,
                          title: title,
                          subject: d,
                          manuscriptready,
                          publishedbefore,
                          planonpublishing,
                          services,
                          // ... add what you need (avoid file fields)
                        }).toString();

                        console.log("services____", services);

                        if ("logo" == pc) {
                          window.location =
                            f + "final-step?" + a.data.id + "&" + params;
                        } else {
                          window.location =
                            f + "thankyou?" + a.data.id + "&" + params;
                        }
                      }, 3e3))
                    : a?.errors && createToast("error", a?.errors.name[0]));
            },
            error: function (a, i, t) {
              if (
                ($(e)
                  .find(".error")
                  .html("Error Occurred " + t),
                $(e).find(".loader").hide(),
                "string" == typeof e)
              )
                createToast("error___", e);
              else {
                var r = Object.entries(e);
                console.log("t____1", r);
              }
            },
          });
        },
      });
      setTimeout(function () {
        var ip = $(".form_submission").find('[name="ip"]').val();
        $.ajax({
          type: "POST",
          url: "https://tgcrm.net/api/create-tracking-ip/" + BrandID,
          data: {
            url: window.location.href,
            checkout_version: "1.0.0",
            ip: ip,
          },
          success: function (s) {
            // console.log("tracking success", s);
          },
        });
      }, 3000);
    });
  });

/// Tracking api.
