document.addEventListener("DOMContentLoaded", function () {
    document.addEventListener("change", function (e) {
        if (e.target.matches('input[type="radio"][data-toggle]')) {
            const groupName = e.target.name;
            const allRadiosInGroup = document.querySelectorAll(
                `input[name="${groupName}"][type="radio"]`
            );

            allRadiosInGroup.forEach(function (radio) {
                const toggleId = radio.getAttribute("data-toggle");
                if (!toggleId) return;
                const container = document.getElementById(toggleId);
                if (!container) return;

                if (radio.checked) {
                    container.style.display = "block";
                    addRequired(container);
                } else {
                    container.style.display = "none";
                    removeRequired(container);
                }
            });
        }

        if (e.target.matches('input[type="checkbox"][data-toggle]')) {
            const toggleId = e.target.getAttribute("data-toggle");
            if (!toggleId) return;
            const container = document.getElementById(toggleId);
            if (!container) return;

            if (e.target.checked) {
                container.style.display = "block";
                addRequired(container);
            } else {
                container.style.display = "none";
                removeRequired(container);
            }
        }
    });

    function addRequired(container) {
        const inputs = container.querySelectorAll("input, textarea, select");
        inputs.forEach((input) => {
            input.required = true;
        });
    }

    function removeRequired(container) {
        const inputs = container.querySelectorAll("input, textarea, select");
        inputs.forEach((input) => {
            input.required = false;
        });
    }
});
window.addEventListener("load", function (event) {
    VirtualSelect.init({
        ele: ".virtual-select select",
    });
    const otherdiv = document.getElementById("other-div");
    const showOtherDiv = document.getElementById("show-other-div");

    if (otherdiv) {
        otherdiv.addEventListener("change", function () {
            if (!showOtherDiv) {
                console.error("showOtherDiv element not found");
                return;
            }

            if (otherdiv.value === "Others") {
                showOtherDiv.style.display = "block";
                const input = showOtherDiv.querySelector("input[type='text']");
                if (input) input.setAttribute("required", "true");
            } else {
                showOtherDiv.style.display = "none";
                const input = showOtherDiv.querySelector("input[type='text']");
                if (input) {
                    input.removeAttribute("required");
                    input.value = "";
                }
            }
        });
    } else {
        console.error("otherdiv element not found");
    }
    class Phone {
        initializeIntlTelInput() {
            const phoneInputs = document.querySelectorAll(".phone");
            // const parent = document.querySelectorAll('.iti__country-container');
            phoneInputs.forEach((input) => {
                const iti = window.intlTelInput(input, {
                    // dropdownContainer: parent,
                    strictMode: true,
                    initialCountry: "us",
                    onlyCountries: [
                        "al",
                        "ad",
                        "at",
                        "au",
                        "ae",
                        "sa",
                        "at",
                        "br",
                        "ca",
                        "us",
                        "cn",
                        "dk",
                        "cz",
                        "fi",
                        "de",
                        "ge",
                        "is",
                        "jm",
                        "no",
                        "nl",
                        "mx",
                        "pl",
                        "qa",
                        "ro",
                        "ru",
                        "es",
                        "ch",
                        "se",
                        "tr",
                        "kw",
                    ],
                    geoIpLookup: function (callback) {
                        fetch("https://ipinfo.io", {
                            method: "GET",
                        })
                            .then((response) => response.json())
                            .then((data) => {
                                var countryCode =
                                    data && data.country ? data.country : "";
                                if (
                                    ![
                                        "al",
                                        "ad",
                                        "at",
                                        "au",
                                        "ae",
                                        "sa",
                                        "at",
                                        "br",
                                        "ca",
                                        "us",
                                        "cn",
                                        "dk",
                                        "cz",
                                        "fi",
                                        "de",
                                        "ge",
                                        "is",
                                        "jm",
                                        "no",
                                        "nl",
                                        "mx",
                                        "pl",
                                        "qa",
                                        "ro",
                                        "ru",
                                        "es",
                                        "ch",
                                        "se",
                                        "tr",
                                        "kw",
                                    ].includes(countryCode)
                                ) {
                                    countryCode = "us";
                                }
                                callback(countryCode);
                            })
                            .catch((error) => {
                                callback("us");
                            });
                    },
                    showSelectedDialCode: true,
                    loadUtils: () =>
                        import(
                            "https://cdn.jsdelivr.net/npm/intl-tel-input@25.3.1/build/js/utils.js"
                        ),
                });

                input.iti = iti;
            });
        }
    }

    const phone = new Phone();
    phone.initializeIntlTelInput();

    function validateDynamicInputs($form) {
        let isValid = true;
        $form
            .find("input[required], textarea[required], select[required]")
            .each(function () {
                if ($(this).is(":visible") && $(this).val().trim() === "") {
                    $(this).addClass("form-error");
                    isValid = false;
                } else {
                    $(this).removeClass("form-error");
                }
            });
        return isValid;
    }

    function validateEmail($form) {
        const emailField = $form.find(".email");
        const emailValue = emailField.val().trim();
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        emailField.next(".error-message").remove();

        if (!emailValue) {
            // showError(emailField, "Email is required.");
            emailField.addClass("form-error");
            return false;
        } else if (!emailPattern.test(emailValue)) {
            emailField.addClass("form-error");
            showError(
                emailField,
                "Enter a valid email (e.g., user@example.com)"
            );
            console.log("pattern is no valid email");
            return false;
        } else {
            emailField.removeClass("form-error");
            clearError(emailField);
            return true;
        }
    }

    function showError(field, message) {
        field
            .addClass("form-error")
            .after(
                `<span class="error-message text-danger ms-2" style="font-size: 70%">${message}</span>`
            );
    }

    function clearError(field) {
        field.removeClass("form-error").next(".error-message").remove();
    }

    function validatePhone($form) {
        var phoneInput = $form.find(".phone")[0];
        if (phoneInput && phoneInput.iti) {
            var iti = phoneInput.iti;
            if (!iti.isValidNumber()) {
                $form.find(".phone").addClass("form-error");
                return false;
            } else {
                $form.find(".phone").removeClass("form-error");
                return true;
            }
        } else {
            $form.find(".phone").addClass("form-error");
            return false;
        }
    }

    function validateCheckbox($form) {
        let isValid = true;
        $form.find(".checkbox-group").each(function () {
            const $group = $(this);
            const isChecked = $group.find(".terms-checkbox").is(":checked");
            if (!isChecked) {
                $group.find(".servicesList").addClass("form-error");
                $group.find(".radio-label").addClass("form-error-label");
                isValid = false;
            } else {
                $group.find(".servicesList").removeClass("form-error");
                $group.find(".radio-label").removeClass("form-error-label");
            }
        });

        return isValid;
    }

    function validateService($form) {
        var $services = $form.find(".lpService");
        var isValid = true;
        $services.each(function () {
            var serviceValue = $(this).val();
            if (!serviceValue || serviceValue.length === 0) {
                $(this).addClass("form-error");
                isValid = false;
            } else {
                $(this).removeClass("form-error");
            }
        });
        return isValid;
    }

    $(document).on("click", ".sequenceformsubmit", function (e) {
        e.preventDefault();
        var $form = $(this).closest("form");
        var $btn = $(this);
        var servicesValid = validateService($form);
        var checkboxValid = validateCheckbox($form);
        var emailValid = validateEmail($form);
        var phoneValid = validatePhone($form);
        var dynamicValid = validateDynamicInputs($form);
        var isValid =
            servicesValid &&
            emailValid &&
            phoneValid &&
            dynamicValid &&
            checkboxValid;
        if (!isValid) {
            showToast("Please fill all required fields correctly.", "error");
            return;
        }

        var name = $form.find(".name").val();
        var email = $form.find(".email").val();
        var phone = $form.find(".phone").val();

        var selectedGenre = $("#other-div").val();
        var otherGenreValue = $('#show-other-div input[type="text"]')
            .val()
            .trim();
        var manuscriptCompleted = $(
            'input[name="data[Is your manuscript completed?]"]:checked'
        ).val();

        var pagesValue = $('#yesManuscript input[type="number"]').val().trim();

        // services
        const virtualSelectElements = $form.find(".lpService");
        const selectedServices = [];
        virtualSelectElements.each(function () {
            if ($(this).attr("multiple")) {
                const values = this.value;
                if (values) {
                    selectedServices.push(...values);
                }
            } else {
                selectedGenre = this.value;
            }
        });

        $btn.html("Submitting...");
        $btn.attr("disabled", true);
        $.ajax({
            url: "https://tm-brands.digitechtictest.com/api/leads",
            method: "POST",
            headers: {
                Authorization: "IHrxJbCqegITsq5wIvEX4XTmr2tGd8RB1gPKawo0",
                "Content-Type": "application/json",
            },
            data: JSON.stringify({
                name: name,
                email: email,
                phone: phone,
            }),
            success: function (response) {
                console.log(response);
                if (selectedServices.length > 0) {
                    if (response.data && response.data.id) {
                        var lead_id = response.data.id;
                        // Genre
                        let finalGenre =
                            selectedGenre === "Others"
                                ? otherGenreValue
                                : selectedGenre;
                        let leadDataArray = [];
                        leadDataArray.push({
                            question:
                                selectedGenre === "Others"
                                    ? "Other Genre"
                                    : "Genre",
                            answer: finalGenre,
                            lead_type: "text",
                            lead_step: 1,
                        });

                        // Manuscript Completed
                        leadDataArray.push({
                            question: `Is your manuscript completed?`,
                            answer: manuscriptCompleted,
                            lead_type: "text",
                            lead_step: 1,
                        });

                        // If Yes, store pages
                        if (manuscriptCompleted === "Yes" && pagesValue) {
                            leadDataArray.push({
                                question: "Number of pages",
                                answer: pagesValue,
                                lead_type: "text",
                                lead_step: 1,
                            });
                        }

                        // Services
                        if (selectedServices.length > 0) {
                            leadDataArray.push({
                                question: "Services",
                                answer: selectedServices.join(", "),
                                lead_type: "text",
                                lead_step: 1,
                            });
                        }

                        var leadDataPayload = {
                            lead_id: lead_id,
                            lead_step: 1,
                            data: leadDataArray,
                        };

                        $.ajax({
                            url: "https://tm-brands.digitechtictest.com/api/leadData",
                            method: "POST",
                            headers: {
                                Authorization:
                                    "IHrxJbCqegITsq5wIvEX4XTmr2tGd8RB1gPKawo0",
                                "Content-Type": "application/json",
                            },
                            data: JSON.stringify(leadDataPayload),
                            success: function (leadDataResponse) {
                                const errorMsg =
                                    document.getElementById("errormsg");
                                if (errorMsg.style.display == "block") {
                                    errorMsg.style.display = "none";
                                }
                                $btn.html("Submit");
                                $btn.attr("disabled", false);

                                window.location.href = `/thankyou`;
                            },
                            error: function (xhr, status, error) {
                                const errorMsg =
                                    document.getElementById("errormsg");
                                errorMsg.innerHTML = "Error submitting form!";
                                errorMsg.style.display = "block";
                                $btn.html("Submit");
                                $btn.attr("disabled", false);
                            },
                        });
                    } else {
                        const errorMsg = document.getElementById("errormsg");
                        errorMsg.innerHTML = "Email Already Exists!";
                        errorMsg.style.display = "block";
                        $btn.html("Submit");
                        $btn.attr("disabled", false);
                    }
                } else {
                    $btn.html("Submit");
                    $btn.attr("disabled", false);

                    $form[0].submit();
                }
            },
            error: function (xhr, status, error) {
                console.log(error);
                const errorMsg = document.getElementById("errormsg");
                errorMsg.innerHTML = "Error submitting form!";
                errorMsg.style.display = "block";
                $btn.html("Submit");
                $btn.attr("disabled", false);
            },
        });
    });

    $(document).on("click", ".contactformsubmit", function (e) {
        e.preventDefault();
        var $form = $(this).closest("form");
        var $btn = $(this);
        var emailValid = validateEmail($form);
        var phoneValid = validatePhone($form);
        var dynamicValid = validateDynamicInputs($form);
        var isValid = emailValid && phoneValid && dynamicValid;
        if (!isValid) {
            return;
        }

        var name = $form.find(".name").val();
        var email = $form.find(".email").val();
        var phone = $form.find(".phone").val();
        var message = $form.find(".message").val();

        $btn.html("Submitting...");
        $btn.attr("disabled", true);
        $.ajax({
            url: "https://tm-brands.digitechtictest.com/api/leads",
            method: "POST",
            headers: {
                Authorization: "IHrxJbCqegITsq5wIvEX4XTmr2tGd8RB1gPKawo0",
                "Content-Type": "application/json",
            },
            data: JSON.stringify({
                name: name,
                email: email,
                phone: phone,
            }),
            success: function (response) {
                if (response.data && response.data.id) {
                    var lead_id = response.data.id;
                    var leadData = {
                        lead_id: lead_id,
                        lead_step: 1,
                        data: [
                            {
                                question: "Message",
                                answer: message,
                                lead_type: "text",
                                lead_step: 1,
                            },
                        ],
                    };

                    $.ajax({
                        url: "https://tm-brands.digitechtictest.com/api/leadData",
                        method: "POST",
                        headers: {
                            Authorization:
                                "IHrxJbCqegITsq5wIvEX4XTmr2tGd8RB1gPKawo0",
                            "Content-Type": "application/json",
                        },
                        data: JSON.stringify(leadData),
                        success: function (leadDataResponse) {
                            const errorMsg =
                                document.getElementById("errormsg");
                            if (errorMsg.style.display == "block") {
                                errorMsg.style.display = "none";
                            }
                            $btn.html("Submit");
                            $btn.attr("disabled", false);
                            window.location.href = `/thankyou`;
                        },
                        error: function (xhr, status, error) {
                            const errorMsg =
                                document.getElementById("errormsg");
                            errorMsg.innerHTML = "Error submitting form!";

                            errorMsg.style.display = "block";
                            $(".contactformsubmit").removeAttr("disabled");
                        },
                    });
                } else {
                    const errorMsg = document.getElementById("errormsg");
                    errorMsg.innerHTML = "Email Already Exists!";

                    errorMsg.style.display = "block";
                    $btn.html("Discuss your Requirements");
                    $btn.attr("disabled", false);
                }
            },
            error: function (xhr, status, error) {
                console.log(error);
                const errorMsg = document.getElementById("errormsg");
                errorMsg.innerHTML = "Error submitting form!";
                errorMsg.style.display = "block";

                $btn.html("Discuss your Requirements");
                $btn.attr("disabled", false);
            },
        });
    });
    $(document).on("click", ".leadformsubmit", function (e) {
        e.preventDefault();
        var $form = $(this).closest("form");
        var $btn = $(this);
        var emailValid = validateEmail($form);
        var phoneValid = validatePhone($form);
        var dynamicValid = validateDynamicInputs($form);
        var servicesValid = validateService($form);
        var isValid = emailValid && phoneValid && dynamicValid && servicesValid;
        if (!isValid) {
            return;
        }

        var name = $form.find(".name").val();
        var email = $form.find(".email").val();
        var phone = $form.find(".phone").val();
        // services
        const virtualSelectElements = $form.find(".lpService");
        const selectedServices = [];
        virtualSelectElements.each(function () {
            const selectedValues = this.value;
            if (selectedValues) {
                selectedServices.push(...selectedValues);
            }
        });
        $btn.html("Submitting...");
        $btn.attr("disabled", true);
        $.ajax({
            url: "https://tm-brands.digitechtictest.com/api/leads",
            method: "POST",
            headers: {
                Authorization: "IHrxJbCqegITsq5wIvEX4XTmr2tGd8RB1gPKawo0",
                "Content-Type": "application/json",
            },
            data: JSON.stringify({
                name: name,
                email: email,
                phone: phone,
            }),
            success: function (response) {
                if (selectedServices.length > 0) {
                    if (response.data && response.data.id) {
                        var lead_id = response.data.id;
                        var leadData = {
                            lead_id: lead_id,
                            lead_step: 1,
                            data: [
                                {
                                    question: "Services",
                                    answer: selectedServices.join(", "),
                                    lead_type: "text",
                                    lead_step: 1,
                                },
                            ],
                        };

                        $.ajax({
                            url: "https://tm-brands.digitechtictest.com/api/leadData",
                            method: "POST",
                            headers: {
                                Authorization:
                                    "IHrxJbCqegITsq5wIvEX4XTmr2tGd8RB1gPKawo0",
                                "Content-Type": "application/json",
                            },
                            data: JSON.stringify(leadData),
                            success: function (leadDataResponse) {
                                const errorMsg =
                                    document.getElementById("errormsg");
                                if (errorMsg.style.display == "block") {
                                    errorMsg.style.display = "none";
                                }
                                $btn.html("Submit");
                                $btn.attr("disabled", false);

                                // $form[0].reset();
                                // $form[0].submit();
                                window.location.href = `/thankyou`;
                            },
                            error: function (xhr, status, error) {
                                const errorMsg =
                                    document.getElementById("errormsg");
                                errorMsg.innerHTML = "Error submitting form!";
                                errorMsg.style.display = "block";
                                $btn.html("Submit");
                                $btn.attr("disabled", false);
                            },
                        });
                    } else {
                        const errorMsg = document.getElementById("errormsg");
                        errorMsg.innerHTML = "Email Already Exists!";
                        errorMsg.style.display = "block";
                        $btn.html("Submit");
                        $btn.attr("disabled", false);
                    }
                } else {
                    $btn.html("Submit");
                    $btn.attr("disabled", false);
                    window.location.href = `/thankyou`;
                }
            },
            error: function (xhr, status, error) {
                console.log(error);
                const errorMsg = document.getElementById("errormsg");
                errorMsg.innerHTML = "Error submitting form!";
                errorMsg.style.display = "block";

                $btn.html("Discuss your Requirements");
                $btn.attr("disabled", false);
            },
        });
    });

    $(document).on("click", ".leadformsubmit2", function (e) {
        e.preventDefault();
        var $form = $(this).closest("form");
        var $btn = $(this);
        var emailValid = validateEmail($form);
        var phoneValid = validatePhone($form);
        var dynamicValid = validateDynamicInputs($form);
        var servicesValid = validateService($form);
        var checkboxValid = validateCheckbox($form);
        var isValid =
            emailValid &&
            phoneValid &&
            dynamicValid &&
            servicesValid &&
            checkboxValid;
        if (!isValid) {
            return;
        }

        var name = $form.find(".name").val();
        var email = $form.find(".email").val();
        var phone = $form.find(".phone").val();
        // services
        const virtualSelectElements = $form.find(".lpService");
        const selectedServices = [];
        virtualSelectElements.each(function () {
            const selectedValues = this.value;
            if (selectedValues) {
                selectedServices.push(...selectedValues);
            }
        });
        $btn.html("Submitting...");
        $btn.attr("disabled", true);
        $.ajax({
            url: "https://tm-brands.digitechtictest.com/api/leads",
            method: "POST",
            headers: {
                Authorization: "IHrxJbCqegITsq5wIvEX4XTmr2tGd8RB1gPKawo0",
                "Content-Type": "application/json",
            },
            data: JSON.stringify({
                name: name,
                email: email,
                phone: phone,
            }),
            success: function (response) {
                if (selectedServices.length > 0) {
                    if (response.data && response.data.id) {
                        var lead_id = response.data.id;
                        var leadData = {
                            lead_id: lead_id,
                            lead_step: 1,
                            data: [
                                {
                                    question: "Services",
                                    answer: selectedServices.join(", "),
                                    lead_type: "text",
                                    lead_step: 1,
                                },
                            ],
                        };

                        $.ajax({
                            url: "https://tm-brands.digitechtictest.com/api/leadData",
                            method: "POST",
                            headers: {
                                Authorization:
                                    "IHrxJbCqegITsq5wIvEX4XTmr2tGd8RB1gPKawo0",
                                "Content-Type": "application/json",
                            },
                            data: JSON.stringify(leadData),
                            success: function (leadDataResponse) {
                                const errorMsg =
                                    document.getElementById("errormsg");
                                if (errorMsg.style.display == "block") {
                                    errorMsg.style.display = "none";
                                }
                                $btn.html("Submit");
                                $btn.attr("disabled", false);

                                // $form[0].reset();
                                // $form[0].submit();
                                window.location.href = `/thankyou`;
                            },
                            error: function (xhr, status, error) {
                                const errorMsg =
                                    document.getElementById("errormsg");
                                errorMsg.innerHTML = "Error submitting form!";
                                errorMsg.style.display = "block";
                                $btn.html("Submit");
                                $btn.attr("disabled", false);
                            },
                        });
                    } else {
                        const errorMsg = document.getElementById("errormsg");
                        errorMsg.innerHTML = "Email Already Exists!";
                        errorMsg.style.display = "block";
                        $btn.html("Submit");
                        $btn.attr("disabled", false);
                    }
                } else {
                    $btn.html("Submit");
                    $btn.attr("disabled", false);
                    window.location.href = `/thankyou`;
                }
            },
            error: function (xhr, status, error) {
                console.log(error);
                const errorMsg = document.getElementById("errormsg");
                errorMsg.innerHTML = "Error submitting form!";
                errorMsg.style.display = "block";

                $btn.html("Discuss your Requirements");
                $btn.attr("disabled", false);
            },
        });
    });
});
