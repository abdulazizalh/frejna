/* FREJNA — loads pricing, portfolio and client-logo content from Supabase
   and renders it into the page using the site's existing CSS classes.
   If Supabase hasn't been configured yet (js/supabase-config.js still has
   placeholder values), every function below quietly does nothing and the
   page keeps showing its built-in static content. */
(function () {
  "use strict";

  var CATEGORY_LABELS = {
    "branding": { ar: "الهوية البصرية", en: "Branding" },
    "design": { ar: "التصميم", en: "Design" },
    "ai-videos": { ar: "فيديوهات الذكاء الاصطناعي", en: "AI Videos" },
    "websites": { ar: "المواقع", en: "Websites" },
    "prototypes": { ar: "النماذج التفاعلية", en: "Prototypes" }
  };

  var SERVICE_REQUEST_LABEL = { ar: "اطلب الخدمة", en: "Request Service" };
  var POPULAR_BADGE = { ar: "الأكثر طلباً", en: "Most Popular" };

  function isConfigured() {
    return !!(window.FREJNA_SUPABASE_URL &&
      window.FREJNA_SUPABASE_URL !== "YOUR_SUPABASE_URL" &&
      window.supabase);
  }

  function getClient() {
    if (!isConfigured()) return null;
    if (!window.__frejnaClient) {
      window.__frejnaClient = window.supabase.createClient(window.FREJNA_SUPABASE_URL, window.FREJNA_SUPABASE_ANON_KEY);
    }
    return window.__frejnaClient;
  }

  function bilingual(ar, en) {
    return '<span class="ar">' + ar + '</span><span class="en">' + en + '</span>';
  }

  async function fetchPricing(page) {
    var client = getClient();
    if (!client) return null;
    var res = await client.from("pricing_items").select("*").eq("page", page)
      .order("sort_order", { ascending: true });
    if (res.error) { console.error("FREJNA: pricing fetch failed", res.error); return null; }
    return res.data;
  }

  async function fetchPortfolio() {
    var client = getClient();
    if (!client) return null;
    var res = await client.from("portfolio_projects").select("*").order("sort_order", { ascending: true });
    if (res.error) { console.error("FREJNA: portfolio fetch failed", res.error); return null; }
    return res.data;
  }

  async function fetchClientLogos() {
    var client = getClient();
    if (!client) return null;
    var res = await client.from("client_logos").select("*").order("sort_order", { ascending: true });
    if (res.error) { console.error("FREJNA: client logos fetch failed", res.error); return null; }
    return res.data;
  }

  /* ---------------- Pricing rendering ---------------- */

  function priceRowHtml(item) {
    var desc = item.description_ar ? '<div class="price-row__desc">' + bilingual(item.description_ar, item.description_en || "") + "</div>" : "";
    return (
      '<div class="price-row">' +
        "<div>" +
          '<div class="price-row__title">' + bilingual(item.title_ar, item.title_en) + "</div>" +
          desc +
        "</div>" +
        '<div class="price-row__price">' + bilingual(item.price_display_ar, item.price_display_en) + "</div>" +
      "</div>"
    );
  }

  function pricingCardHtml(item, requestHref) {
    var badge = item.is_popular
      ? '<div class="pricing-card__badge">' + bilingual(POPULAR_BADGE.ar, POPULAR_BADGE.en) + "</div>"
      : "";
    var note = item.description_ar ? '<p class="pricing-card__note">' + bilingual(item.description_ar, item.description_en || "") + "</p>" : "";
    var features = (item.features || []).map(function (f) {
      return (
        "<li>" +
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="5 13 10 18 19 7"/></svg>' +
          "<span>" + bilingual(f.ar, f.en) + "</span>" +
        "</li>"
      );
    }).join("");
    var btnClass = item.is_popular ? "btn-primary" : "btn-outline";

    return (
      '<div class="pricing-card' + (item.is_popular ? " pricing-card--popular" : "") + '">' +
        badge +
        '<div class="pricing-card__name">' + bilingual(item.title_ar, item.title_en) + "</div>" +
        '<div class="pricing-card__price">' + bilingual(item.price_display_ar, item.price_display_en) + "</div>" +
        note +
        '<ul class="pricing-card__list">' + features + "</ul>" +
        '<a href="' + requestHref + '" class="btn ' + btnClass + ' btn-block">' + bilingual(SERVICE_REQUEST_LABEL.ar, SERVICE_REQUEST_LABEL.en) + "</a>" +
      "</div>"
    );
  }

  function addonChipHtml(item) {
    return (
      '<div class="addon-chip">' + bilingual(item.title_ar, item.title_en) +
      " <b>" + bilingual(item.price_display_ar, item.price_display_en) + "</b></div>"
    );
  }

  // containers: { main: el|null, packages: el|null, games: el|null, addons: el|null }
  async function renderPricing(page, containers, requestHref) {
    var items = await fetchPricing(page);
    if (!items || !items.length) return; // not configured, or nothing saved yet — keep static fallback

    var bySection = {};
    items.forEach(function (item) {
      (bySection[item.section] = bySection[item.section] || []).push(item);
    });

    Object.keys(containers).forEach(function (section) {
      var el = containers[section];
      var sectionItems = bySection[section];
      if (!el || !sectionItems || !sectionItems.length) return;

      if (section === "addons") {
        el.innerHTML = sectionItems.map(addonChipHtml).join("");
      } else if (sectionItems.some(function (i) { return i.features && i.features.length; })) {
        el.className = el.className.replace(/\bprice-list\b/, "pricing-grid");
        el.innerHTML = sectionItems.map(function (i) { return pricingCardHtml(i, requestHref); }).join("");
      } else {
        el.innerHTML = sectionItems.map(priceRowHtml).join("");
      }
    });
  }

  /* ---------------- Portfolio rendering ---------------- */

  function portfolioCardHtml(project) {
    var label = CATEGORY_LABELS[project.category] || { ar: project.category, en: project.category };
    var client = project.client_name ? '<p class="portfolio-card__client">' + project.client_name + "</p>" : "";
    var inner = (
      '<div class="portfolio-card__image" style="background-image:url(\'' + project.cover_image_url + "')\"></div>" +
      '<div class="portfolio-card__body">' +
        '<span class="portfolio-card__category">' + bilingual(label.ar, label.en) + "</span>" +
        '<h3 class="portfolio-card__title">' + bilingual(project.name_ar, project.name_en) + "</h3>" +
        client +
      "</div>"
    );
    var tag = project.project_url ? "a" : "div";
    var href = project.project_url ? ' href="' + project.project_url + '" target="_blank" rel="noopener"' : "";
    return "<" + tag + ' class="portfolio-card" data-category="' + project.category + '"' + href + ">" + inner + "</" + tag + ">";
  }

  async function renderPortfolio(gridEl, emptyEl, filtersEl) {
    var projects = await fetchPortfolio();
    if (!projects || !projects.length) return; // keep the honest empty state

    gridEl.innerHTML = projects.map(portfolioCardHtml).join("");
    gridEl.style.display = "grid";
    if (emptyEl) emptyEl.style.display = "none";

    if (filtersEl) {
      var buttons = filtersEl.querySelectorAll(".filter-btn");
      buttons.forEach(function (btn, i) {
        btn.addEventListener("click", function () {
          buttons.forEach(function (b) { b.classList.remove("is-active"); });
          btn.classList.add("is-active");
          var category = btn.getAttribute("data-category");
          gridEl.querySelectorAll(".portfolio-card").forEach(function (card) {
            var show = !category || category === "all" || card.getAttribute("data-category") === category;
            card.style.display = show ? "" : "none";
          });
        });
      });
    }
  }

  /* ---------------- Client logos rendering ---------------- */

  function clientLogoSlotHtml(logo) {
    var tag = logo.website_url ? "a" : "div";
    var href = logo.website_url ? ' href="' + logo.website_url + '" target="_blank" rel="noopener"' : "";
    return (
      "<" + tag + ' class="client-slot client-slot--logo"' + href + ">" +
        '<img src="' + logo.logo_url + '" alt="' + (logo.name || "") + '">' +
      "</" + tag + ">"
    );
  }

  async function renderClientLogos(visualEl, moreSlotEl, noteEl) {
    var logos = await fetchClientLogos();
    if (!logos || !logos.length) return; // keep the honest placeholder slots

    var placeholders = visualEl.querySelectorAll(".client-slot:not(.client-slot--more)");
    placeholders.forEach(function (el) { el.remove(); });

    var html = logos.map(clientLogoSlotHtml).join("");
    if (moreSlotEl) {
      moreSlotEl.insertAdjacentHTML("beforebegin", html);
    } else {
      visualEl.insertAdjacentHTML("beforeend", html);
    }

    if (noteEl) {
      noteEl.innerHTML = bilingual(
        "مجموعة من شركائنا — والمزيد قادم قريباً.",
        "A selection of our partners — more joining soon."
      );
    }
  }

  window.FrejnaLive = {
    isConfigured: isConfigured,
    renderPricing: renderPricing,
    renderPortfolio: renderPortfolio,
    renderClientLogos: renderClientLogos
  };
})();
