/* FREJNA Admin Dashboard */
(function () {
  "use strict";

  var client = null;

  function showConfigError() {
    document.getElementById("login-screen").innerHTML =
      '<div class="admin-login__card"><div class="admin-login__title">Not connected yet</div>' +
      '<p class="admin-login__sub">This dashboard needs its database connection set up first ' +
      '(js/supabase-config.js still has placeholder values).</p></div>';
  }

  function init() {
    if (!window.FREJNA_SUPABASE_URL || window.FREJNA_SUPABASE_URL === "YOUR_SUPABASE_URL" || !window.supabase) {
      showConfigError();
      return;
    }
    client = window.supabase.createClient(window.FREJNA_SUPABASE_URL, window.FREJNA_SUPABASE_ANON_KEY);

    wireLogin();
    wireTabs();
    wirePricingForm();
    wirePortfolioForm();
    wireLogosForm();

    client.auth.getSession().then(function (res) {
      if (res.data.session) showDashboard(res.data.session);
    });

    client.auth.onAuthStateChange(function (event, session) {
      if (session) {
        showDashboard(session);
      } else {
        document.getElementById("login-screen").style.display = "flex";
        document.getElementById("dashboard-screen").style.display = "none";
      }
    });
  }

  /* ---------------- Auth ---------------- */

  function wireLogin() {
    document.getElementById("login-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var status = document.getElementById("login-status");
      status.className = "admin-status";
      var email = document.getElementById("login-email").value.trim();
      var password = document.getElementById("login-password").value;

      client.auth.signInWithPassword({ email: email, password: password }).then(function (res) {
        if (res.error) {
          status.textContent = res.error.message;
          status.classList.add("is-visible", "is-error");
        }
      });
    });

    document.getElementById("logout-btn").addEventListener("click", function () {
      client.auth.signOut();
    });
  }

  function showDashboard(session) {
    document.getElementById("login-screen").style.display = "none";
    document.getElementById("dashboard-screen").style.display = "block";
    document.getElementById("admin-user-email").textContent = session.user.email;
    loadPricingList();
    loadPortfolioList();
    loadLogosList();
  }

  /* ---------------- Tabs ---------------- */

  function wireTabs() {
    var tabs = document.querySelectorAll(".admin-tab");
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        tabs.forEach(function (t) { t.classList.remove("is-active"); });
        tab.classList.add("is-active");
        document.querySelectorAll(".admin-panel").forEach(function (p) { p.classList.remove("is-active"); });
        document.getElementById("panel-" + tab.dataset.tab).classList.add("is-active");
      });
    });
  }

  /* ---------------- Helpers ---------------- */

  function setStatus(el, message, isError) {
    el.textContent = message;
    el.className = "admin-status is-visible " + (isError ? "is-error" : "is-success");
  }

  function parseFeatures(text) {
    var lines = text.split("\n").map(function (l) { return l.trim(); }).filter(Boolean);
    if (!lines.length) return null;
    return lines.map(function (line) {
      var parts = line.split("::");
      return { ar: (parts[0] || "").trim(), en: (parts[1] || "").trim() };
    });
  }

  function featuresToText(features) {
    if (!features || !features.length) return "";
    return features.map(function (f) { return f.ar + " :: " + f.en; }).join("\n");
  }

  async function uploadImage(bucket, file) {
    var path = Date.now() + "-" + file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    var res = await client.storage.from(bucket).upload(path, file);
    if (res.error) throw res.error;
    var pub = client.storage.from(bucket).getPublicUrl(path);
    return pub.data.publicUrl;
  }

  function wireImageUpload(inputId, previewId, urlId, bucket, statusEl) {
    document.getElementById(inputId).addEventListener("change", function (e) {
      var file = e.target.files[0];
      if (!file) return;
      uploadImage(bucket, file).then(function (url) {
        document.getElementById(urlId).value = url;
        var preview = document.getElementById(previewId);
        preview.src = url;
        preview.style.display = "block";
      }).catch(function (err) {
        setStatus(statusEl, "Image upload failed: " + err.message, true);
      });
    });
  }

  /* ---------------- Pricing ---------------- */

  function wirePricingForm() {
    document.getElementById("pricing-page-select").addEventListener("change", loadPricingList);
    document.getElementById("pricing-cancel").addEventListener("click", resetPricingForm);

    document.getElementById("pricing-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var status = document.getElementById("pricing-status");
      var id = document.getElementById("pricing-id").value;
      var payload = {
        page: document.getElementById("pricing-page-select").value,
        section: document.getElementById("pricing-section").value,
        sort_order: Number(document.getElementById("pricing-sort").value) || 0,
        title_ar: document.getElementById("pricing-title-ar").value.trim(),
        title_en: document.getElementById("pricing-title-en").value.trim(),
        description_ar: document.getElementById("pricing-desc-ar").value.trim() || null,
        description_en: document.getElementById("pricing-desc-en").value.trim() || null,
        price_display_ar: document.getElementById("pricing-price-ar").value.trim(),
        price_display_en: document.getElementById("pricing-price-en").value.trim(),
        is_popular: document.getElementById("pricing-popular").checked,
        features: parseFeatures(document.getElementById("pricing-features").value)
      };

      var query = id
        ? client.from("pricing_items").update(payload).eq("id", id)
        : client.from("pricing_items").insert(payload);

      query.then(function (res) {
        if (res.error) { setStatus(status, res.error.message, true); return; }
        setStatus(status, "Saved.", false);
        resetPricingForm();
        loadPricingList();
      });
    });
  }

  function resetPricingForm() {
    document.getElementById("pricing-form").reset();
    document.getElementById("pricing-id").value = "";
    document.getElementById("pricing-form-title").textContent = "Add a pricing item";
    document.getElementById("pricing-sort").value = "1";
  }

  function editPricingItem(item) {
    document.getElementById("pricing-id").value = item.id;
    document.getElementById("pricing-section").value = item.section;
    document.getElementById("pricing-sort").value = item.sort_order;
    document.getElementById("pricing-title-ar").value = item.title_ar;
    document.getElementById("pricing-title-en").value = item.title_en;
    document.getElementById("pricing-desc-ar").value = item.description_ar || "";
    document.getElementById("pricing-desc-en").value = item.description_en || "";
    document.getElementById("pricing-price-ar").value = item.price_display_ar;
    document.getElementById("pricing-price-en").value = item.price_display_en;
    document.getElementById("pricing-popular").checked = item.is_popular;
    document.getElementById("pricing-features").value = featuresToText(item.features);
    document.getElementById("pricing-form-title").textContent = "Edit pricing item";
    document.getElementById("pricing-form").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function deletePricingItem(id) {
    if (!confirm("Delete this pricing item?")) return;
    client.from("pricing_items").delete().eq("id", id).then(function (res) {
      if (res.error) { alert(res.error.message); return; }
      loadPricingList();
    });
  }

  function loadPricingList() {
    var page = document.getElementById("pricing-page-select").value;
    var listEl = document.getElementById("pricing-list");
    listEl.innerHTML = '<p class="admin-empty">Loading…</p>';

    client.from("pricing_items").select("*").eq("page", page)
      .order("section", { ascending: true }).order("sort_order", { ascending: true })
      .then(function (res) {
        if (res.error) { listEl.innerHTML = '<p class="admin-empty">' + res.error.message + "</p>"; return; }
        if (!res.data.length) { listEl.innerHTML = '<p class="admin-empty">No pricing items for this page yet.</p>'; return; }

        var bySection = {};
        res.data.forEach(function (item) { (bySection[item.section] = bySection[item.section] || []).push(item); });

        listEl.innerHTML = Object.keys(bySection).map(function (section) {
          var rows = bySection[section].map(function (item) {
            return (
              '<div class="admin-item">' +
                '<div class="admin-item__main">' +
                  '<div class="admin-item__title">' + item.title_en + " / " + item.title_ar + "</div>" +
                  '<div class="admin-item__meta">' + item.price_display_en + (item.is_popular ? " • Popular" : "") + "</div>" +
                "</div>" +
                '<div class="admin-item__actions">' +
                  '<button type="button" class="btn btn-outline btn-sm" data-edit="' + item.id + '">Edit</button>' +
                  '<button type="button" class="btn btn-outline btn-sm" data-delete="' + item.id + '">Delete</button>' +
                "</div>" +
              "</div>"
            );
          }).join("");
          return '<div class="admin-row-group"><div class="admin-row-group__title">' + section + "</div>" + rows + "</div>";
        }).join("");

        listEl.querySelectorAll("[data-edit]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var item = res.data.find(function (i) { return i.id === btn.dataset.edit; });
            editPricingItem(item);
          });
        });
        listEl.querySelectorAll("[data-delete]").forEach(function (btn) {
          btn.addEventListener("click", function () { deletePricingItem(btn.dataset.delete); });
        });
      });
  }

  /* ---------------- Portfolio ---------------- */

  function wirePortfolioForm() {
    wireImageUpload("portfolio-image", "portfolio-image-preview", "portfolio-image-url", "portfolio", document.getElementById("portfolio-status"));
    document.getElementById("portfolio-cancel").addEventListener("click", resetPortfolioForm);

    document.getElementById("portfolio-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var status = document.getElementById("portfolio-status");
      var id = document.getElementById("portfolio-id").value;
      var imageUrl = document.getElementById("portfolio-image-url").value;
      if (!imageUrl) { setStatus(status, "Please choose a cover image.", true); return; }

      var payload = {
        name_ar: document.getElementById("portfolio-name-ar").value.trim(),
        name_en: document.getElementById("portfolio-name-en").value.trim(),
        client_name: document.getElementById("portfolio-client").value.trim() || null,
        category: document.getElementById("portfolio-category").value,
        cover_image_url: imageUrl,
        description_ar: document.getElementById("portfolio-desc-ar").value.trim() || null,
        description_en: document.getElementById("portfolio-desc-en").value.trim() || null,
        project_url: document.getElementById("portfolio-url").value.trim() || null,
        sort_order: Number(document.getElementById("portfolio-sort").value) || 0
      };

      var query = id
        ? client.from("portfolio_projects").update(payload).eq("id", id)
        : client.from("portfolio_projects").insert(payload);

      query.then(function (res) {
        if (res.error) { setStatus(status, res.error.message, true); return; }
        setStatus(status, "Saved.", false);
        resetPortfolioForm();
        loadPortfolioList();
      });
    });
  }

  function resetPortfolioForm() {
    document.getElementById("portfolio-form").reset();
    document.getElementById("portfolio-id").value = "";
    document.getElementById("portfolio-image-url").value = "";
    document.getElementById("portfolio-image-preview").style.display = "none";
    document.getElementById("portfolio-form-title").textContent = "Add a project";
    document.getElementById("portfolio-sort").value = "1";
  }

  function editPortfolioItem(item) {
    document.getElementById("portfolio-id").value = item.id;
    document.getElementById("portfolio-name-ar").value = item.name_ar;
    document.getElementById("portfolio-name-en").value = item.name_en;
    document.getElementById("portfolio-client").value = item.client_name || "";
    document.getElementById("portfolio-category").value = item.category;
    document.getElementById("portfolio-image-url").value = item.cover_image_url;
    var preview = document.getElementById("portfolio-image-preview");
    preview.src = item.cover_image_url;
    preview.style.display = "block";
    document.getElementById("portfolio-desc-ar").value = item.description_ar || "";
    document.getElementById("portfolio-desc-en").value = item.description_en || "";
    document.getElementById("portfolio-url").value = item.project_url || "";
    document.getElementById("portfolio-sort").value = item.sort_order;
    document.getElementById("portfolio-form-title").textContent = "Edit project";
    document.getElementById("portfolio-form").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function deletePortfolioItem(id) {
    if (!confirm("Delete this project?")) return;
    client.from("portfolio_projects").delete().eq("id", id).then(function (res) {
      if (res.error) { alert(res.error.message); return; }
      loadPortfolioList();
    });
  }

  function loadPortfolioList() {
    var listEl = document.getElementById("portfolio-list");
    listEl.innerHTML = '<p class="admin-empty">Loading…</p>';

    client.from("portfolio_projects").select("*").order("sort_order", { ascending: true }).then(function (res) {
      if (res.error) { listEl.innerHTML = '<p class="admin-empty">' + res.error.message + "</p>"; return; }
      if (!res.data.length) { listEl.innerHTML = '<p class="admin-empty">No projects added yet.</p>'; return; }

      listEl.innerHTML = res.data.map(function (item) {
        return (
          '<div class="admin-item">' +
            '<img class="admin-item__thumb" src="' + item.cover_image_url + '" alt="">' +
            '<div class="admin-item__main">' +
              '<div class="admin-item__title">' + item.name_en + " / " + item.name_ar + "</div>" +
              '<div class="admin-item__meta">' + item.category + (item.client_name ? " • " + item.client_name : "") + "</div>" +
            "</div>" +
            '<div class="admin-item__actions">' +
              '<button type="button" class="btn btn-outline btn-sm" data-edit="' + item.id + '">Edit</button>' +
              '<button type="button" class="btn btn-outline btn-sm" data-delete="' + item.id + '">Delete</button>' +
            "</div>" +
          "</div>"
        );
      }).join("");

      listEl.querySelectorAll("[data-edit]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var item = res.data.find(function (i) { return i.id === btn.dataset.edit; });
          editPortfolioItem(item);
        });
      });
      listEl.querySelectorAll("[data-delete]").forEach(function (btn) {
        btn.addEventListener("click", function () { deletePortfolioItem(btn.dataset.delete); });
      });
    });
  }

  /* ---------------- Client logos ---------------- */

  function wireLogosForm() {
    wireImageUpload("logo-image", "logo-image-preview", "logo-image-url", "logos", document.getElementById("logo-status"));
    document.getElementById("logo-cancel").addEventListener("click", resetLogoForm);

    document.getElementById("logos-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var status = document.getElementById("logo-status");
      var id = document.getElementById("logo-id").value;
      var imageUrl = document.getElementById("logo-image-url").value;
      if (!imageUrl) { setStatus(status, "Please choose a logo image.", true); return; }

      var payload = {
        name: document.getElementById("logo-name").value.trim(),
        website_url: document.getElementById("logo-website").value.trim() || null,
        logo_url: imageUrl,
        sort_order: Number(document.getElementById("logo-sort").value) || 0
      };

      var query = id
        ? client.from("client_logos").update(payload).eq("id", id)
        : client.from("client_logos").insert(payload);

      query.then(function (res) {
        if (res.error) { setStatus(status, res.error.message, true); return; }
        setStatus(status, "Saved.", false);
        resetLogoForm();
        loadLogosList();
      });
    });
  }

  function resetLogoForm() {
    document.getElementById("logos-form").reset();
    document.getElementById("logo-id").value = "";
    document.getElementById("logo-image-url").value = "";
    document.getElementById("logo-image-preview").style.display = "none";
    document.getElementById("logos-form-title").textContent = "Add a client logo";
    document.getElementById("logo-sort").value = "1";
  }

  function editLogoItem(item) {
    document.getElementById("logo-id").value = item.id;
    document.getElementById("logo-name").value = item.name;
    document.getElementById("logo-website").value = item.website_url || "";
    document.getElementById("logo-image-url").value = item.logo_url;
    var preview = document.getElementById("logo-image-preview");
    preview.src = item.logo_url;
    preview.style.display = "block";
    document.getElementById("logo-sort").value = item.sort_order;
    document.getElementById("logos-form-title").textContent = "Edit client logo";
    document.getElementById("logos-form").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function deleteLogoItem(id) {
    if (!confirm("Delete this client logo?")) return;
    client.from("client_logos").delete().eq("id", id).then(function (res) {
      if (res.error) { alert(res.error.message); return; }
      loadLogosList();
    });
  }

  function loadLogosList() {
    var listEl = document.getElementById("logos-list");
    listEl.innerHTML = '<p class="admin-empty">Loading…</p>';

    client.from("client_logos").select("*").order("sort_order", { ascending: true }).then(function (res) {
      if (res.error) { listEl.innerHTML = '<p class="admin-empty">' + res.error.message + "</p>"; return; }
      if (!res.data.length) { listEl.innerHTML = '<p class="admin-empty">No client logos added yet.</p>'; return; }

      listEl.innerHTML = res.data.map(function (item) {
        return (
          '<div class="admin-item">' +
            '<img class="admin-item__thumb" src="' + item.logo_url + '" alt="">' +
            '<div class="admin-item__main">' +
              '<div class="admin-item__title">' + item.name + "</div>" +
              '<div class="admin-item__meta">' + (item.website_url || "") + "</div>" +
            "</div>" +
            '<div class="admin-item__actions">' +
              '<button type="button" class="btn btn-outline btn-sm" data-edit="' + item.id + '">Edit</button>' +
              '<button type="button" class="btn btn-outline btn-sm" data-delete="' + item.id + '">Delete</button>' +
            "</div>" +
          "</div>"
        );
      }).join("");

      listEl.querySelectorAll("[data-edit]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var item = res.data.find(function (i) { return i.id === btn.dataset.edit; });
          editLogoItem(item);
        });
      });
      listEl.querySelectorAll("[data-delete]").forEach(function (btn) {
        btn.addEventListener("click", function () { deleteLogoItem(btn.dataset.delete); });
      });
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
