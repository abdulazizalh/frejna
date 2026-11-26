/* FREJNA — shared site behaviour: language switching, nav, filters, form */
(function () {
  "use strict";

  var STORAGE_KEY = "frejna-lang";

  /* ---------------- Language ---------------- */

  function getLang() {
    return localStorage.getItem(STORAGE_KEY) || "ar";
  }

  function applyLang(lang) {
    var html = document.documentElement;
    html.setAttribute("lang", lang);
    html.setAttribute("dir", lang === "ar" ? "rtl" : "ltr");
    html.classList.remove("lang-ar", "lang-en");
    html.classList.add("lang-" + lang);

    // Swap attribute-only content (titles, meta, placeholders, option labels, aria-labels)
    var nodes = document.querySelectorAll("[data-ar][data-en]");
    nodes.forEach(function (el) {
      var value = lang === "ar" ? el.getAttribute("data-ar") : el.getAttribute("data-en");
      var target = el.getAttribute("data-target") || "text";
      if (target === "text") {
        el.textContent = value;
      } else if (target === "placeholder") {
        el.setAttribute("placeholder", value);
      } else if (target === "aria-label") {
        el.setAttribute("aria-label", value);
      } else if (target === "content") {
        el.setAttribute("content", value);
      } else if (target === "title") {
        el.setAttribute("title", value);
      }
    });

    document.title = lang === "ar"
      ? document.body.getAttribute("data-title-ar")
      : document.body.getAttribute("data-title-en");

    var toggleLabel = document.querySelectorAll(".lang-toggle__label");
    toggleLabel.forEach(function (el) {
      el.textContent = lang === "ar" ? "English" : "العربية";
    });

    localStorage.setItem(STORAGE_KEY, lang);
  }

  function initLangToggle() {
    var toggles = document.querySelectorAll(".lang-toggle");
    toggles.forEach(function (btn) {
      btn.addEventListener("click", function () {
        applyLang(getLang() === "ar" ? "en" : "ar");
      });
    });
  }

  /* ---------------- Mobile nav ---------------- */

  function initMobileNav() {
    var burger = document.querySelector(".nav__burger");
    var mobile = document.querySelector(".nav__mobile");
    if (!burger || !mobile) return;
    burger.addEventListener("click", function () {
      mobile.classList.toggle("is-open");
      var expanded = mobile.classList.contains("is-open");
      burger.setAttribute("aria-expanded", expanded ? "true" : "false");
    });
    mobile.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        mobile.classList.remove("is-open");
      });
    });
  }

  /* ---------------- Portfolio filters ---------------- */

  function initPortfolioFilters() {
    var buttons = document.querySelectorAll(".filter-btn");
    if (!buttons.length) return;
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        buttons.forEach(function (b) { b.classList.remove("is-active"); });
        btn.classList.add("is-active");
        // No projects exist yet — filtering has nothing to reveal/hide beyond
        // the empty state, which is intentionally shown regardless of filter.
      });
    });
  }

  /* ---------------- Custom select (styled dropdown) ---------------- */

  function selectOption(wrap, option) {
    var hiddenInput = wrap.querySelector("input[type=\"hidden\"]");
    var valueEl = wrap.querySelector(".custom-select__value");
    var options = wrap.querySelectorAll(".custom-select__option");

    options.forEach(function (o) { o.classList.remove("is-selected"); });
    option.classList.add("is-selected");

    hiddenInput.value = option.getAttribute("data-value");
    valueEl.setAttribute("data-ar", option.getAttribute("data-ar"));
    valueEl.setAttribute("data-en", option.getAttribute("data-en"));
    valueEl.textContent = getLang() === "ar" ? option.getAttribute("data-ar") : option.getAttribute("data-en");

    var group = wrap.closest(".form-group");
    if (group) group.classList.remove("has-error");
  }

  function closeCustomSelect(wrap) {
    wrap.classList.remove("is-open");
    wrap.querySelector(".custom-select__trigger").setAttribute("aria-expanded", "false");
  }

  function initCustomSelects() {
    var wraps = document.querySelectorAll(".custom-select");
    if (!wraps.length) return;

    wraps.forEach(function (wrap) {
      var trigger = wrap.querySelector(".custom-select__trigger");
      var options = wrap.querySelectorAll(".custom-select__option");

      trigger.addEventListener("click", function (e) {
        e.stopPropagation();
        var isOpen = wrap.classList.toggle("is-open");
        trigger.setAttribute("aria-expanded", isOpen ? "true" : "false");
      });

      options.forEach(function (option) {
        option.addEventListener("click", function () {
          selectOption(wrap, option);
          closeCustomSelect(wrap);
        });
      });
    });

    document.addEventListener("click", function (e) {
      wraps.forEach(function (wrap) {
        if (!wrap.contains(e.target)) closeCustomSelect(wrap);
      });
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") wraps.forEach(closeCustomSelect);
    });
  }

  /* ---------------- Contact form ---------------- */

  function initContactForm() {
    var form = document.getElementById("contact-form");
    if (!form) return;

    var status = form.querySelector(".form-status");
    var serviceWrap = form.querySelector("#service-select");

    // Pre-select service from ?service=branding style query params
    var params = new URLSearchParams(window.location.search);
    var preselect = params.get("service");
    if (preselect && serviceWrap) {
      var match = serviceWrap.querySelector('.custom-select__option[data-value="' + preselect + '"]');
      if (match) selectOption(serviceWrap, match);
    }

    function setError(group, show) {
      if (!group) return;
      group.classList.toggle("has-error", show);
    }

    function validate() {
      var valid = true;
      var required = form.querySelectorAll("[data-required]");
      required.forEach(function (field) {
        var group = field.closest(".form-group");
        var filled = field.value && field.value.trim().length > 0;
        if (field.type === "email" && filled) {
          filled = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value.trim());
        }
        setError(group, !filled);
        if (!filled) valid = false;
      });
      return valid;
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      status.classList.remove("is-visible", "is-success", "is-error");

      if (!validate()) {
        return;
      }

      var endpoint = form.getAttribute("data-endpoint");
      var isConfigured = endpoint && endpoint.indexOf("YOUR_FORM_ID") === -1;

      if (!isConfigured) {
        // No live email endpoint connected yet — tell the truth instead of
        // pretending the message was delivered.
        status.classList.add("is-visible", "is-error");
        var lang = getLang();
        status.textContent = lang === "ar"
          ? "نموذج التواصل جاهز لكنه غير متصل بالبريد الإلكتروني بعد. يرجى التواصل معنا مباشرة في هذه الأثناء."
          : "This form isn't connected to an inbox yet. Please reach out to us directly for now.";
        return;
      }

      var submitBtn = form.querySelector('button[type="submit"]');
      var originalDisabled = submitBtn.disabled;
      submitBtn.disabled = true;

      fetch(endpoint, {
        method: "POST",
        headers: { "Accept": "application/json" },
        body: new FormData(form)
      }).then(function (response) {
        if (response.ok) {
          form.reset();
          status.classList.add("is-visible", "is-success");
          status.textContent = getLang() === "ar"
            ? "تم إرسال طلبك بنجاح! سنتواصل معك قريباً."
            : "Your request has been sent! We'll be in touch soon.";
        } else {
          throw new Error("Request failed");
        }
      }).catch(function () {
        status.classList.add("is-visible", "is-error");
        status.textContent = getLang() === "ar"
          ? "حدث خطأ أثناء الإرسال. يرجى المحاولة مرة أخرى."
          : "Something went wrong while sending. Please try again.";
      }).finally(function () {
        submitBtn.disabled = originalDisabled;
      });
    });
  }

  /* ---------------- Active nav link ---------------- */

  function markActiveNav() {
    var path = window.location.pathname.split("/").pop() || "index.html";
    document.querySelectorAll(".nav__link, .nav__mobile-link").forEach(function (link) {
      var href = link.getAttribute("href") || "";
      var file = href.split("/").pop().split("#")[0];
      if (file === path || (file === "index.html" && path === "")) {
        link.classList.add("is-active");
      }
    });
  }

  /* ---------------- Header shadow on scroll ---------------- */

  function initHeaderScroll() {
    var header = document.querySelector(".site-header");
    if (!header) return;
    function onScroll() {
      header.style.boxShadow = window.scrollY > 4 ? "0 1px 0 rgba(20,44,80,0.06)" : "none";
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ---------------- 3D tilt on cards (pointer devices only) ---------------- */

  function cardBaseTransform(card) {
    return card.classList.contains("pricing-card--popular") ? "translateY(-10px) scale(1.015)" : "";
  }

  function initTilt() {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    var cards = document.querySelectorAll(".service-card, .pricing-card, .why-card");
    cards.forEach(function (card) {
      var base = cardBaseTransform(card);

      card.addEventListener("mousemove", function (e) {
        var rect = card.getBoundingClientRect();
        var px = (e.clientX - rect.left) / rect.width;
        var py = (e.clientY - rect.top) / rect.height;
        var rotateY = (px - 0.5) * 10;
        var rotateX = (0.5 - py) * 10;
        card.style.transform = base + " perspective(900px) rotateX(" + rotateX.toFixed(2) + "deg) rotateY(" + rotateY.toFixed(2) + "deg)";
      });

      card.addEventListener("mouseleave", function () {
        card.style.transform = base;
      });
    });
  }

  /* ---------------- Hero illustration parallax ---------------- */

  function initHeroParallax() {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    var hero = document.querySelector(".hero");
    var visual = document.querySelector(".hero__visual");
    if (!hero || !visual) return;

    hero.addEventListener("mousemove", function (e) {
      var rect = hero.getBoundingClientRect();
      var px = (e.clientX - rect.left) / rect.width - 0.5;
      var py = (e.clientY - rect.top) / rect.height - 0.5;
      visual.style.transform = "translate(" + (px * -14).toFixed(1) + "px, " + (py * -14).toFixed(1) + "px)";
    });

    hero.addEventListener("mouseleave", function () {
      visual.style.transform = "";
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    applyLang(getLang());
    initLangToggle();
    initMobileNav();
    initPortfolioFilters();
    initCustomSelects();
    initContactForm();
    markActiveNav();
    initHeaderScroll();
    initTilt();
    initHeroParallax();
  });
})();
