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

  /* ---------------- Contact form ---------------- */

  function initContactForm() {
    var form = document.getElementById("contact-form");
    if (!form) return;

    var status = form.querySelector(".form-status");
    var serviceSelect = form.querySelector("#service");

    // Pre-select service from ?service=branding style query params
    var params = new URLSearchParams(window.location.search);
    var preselect = params.get("service");
    if (preselect && serviceSelect) {
      var optionExists = Array.from(serviceSelect.options).some(function (o) { return o.value === preselect; });
      if (optionExists) serviceSelect.value = preselect;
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

  document.addEventListener("DOMContentLoaded", function () {
    applyLang(getLang());
    initLangToggle();
    initMobileNav();
    initPortfolioFilters();
    initContactForm();
    markActiveNav();
    initHeaderScroll();
  });
})();
