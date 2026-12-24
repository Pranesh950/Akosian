(function () {
  var gateView = document.getElementById("gateView");
  var appView = document.getElementById("appView");
  var who = document.getElementById("who");
  var whoName = document.getElementById("whoName");
  var codeForm = document.getElementById("codeForm");
  var codeInput = document.getElementById("code");
  var codeErr = document.getElementById("codeErr");
  var codeSubmit = document.getElementById("codeSubmit");
  var googleBtn = document.getElementById("googleBtn");
  var entryForm = document.getElementById("entryForm");
  var entryKind = document.getElementById("entryKind");
  var entryNote = document.getElementById("entryNote");
  var entryErr = document.getElementById("entryErr");
  var entrySubmit = document.getElementById("entrySubmit");
  var entriesEl = document.getElementById("entries");
  var emptyEl = document.getElementById("empty");
  var countEl = document.getElementById("count");
  var dot = document.getElementById("dot");
  var statusText = document.getElementById("statusText");
  var whoopConnect = document.getElementById("whoopConnect");
  var whoopSync = document.getElementById("whoopSync");
  var whoopDisconnect = document.getElementById("whoopDisconnect");
  var whoopSub = document.getElementById("whoopSub");
  var garminForm = document.getElementById("garminForm");
  var garminKey = document.getElementById("garminKey");
  var garminConnect = document.getElementById("garminConnect");
  var garminSync = document.getElementById("garminSync");
  var garminDisconnect = document.getElementById("garminDisconnect");
  var garminSub = document.getElementById("garminSub");
  var connectNote = document.getElementById("connectNote");
  var ovDate = document.getElementById("ovDate");
  var ovSync = document.getElementById("ovSync");
  var ovStatus = document.getElementById("ovStatus");
  var ovStatusText = document.getElementById("ovStatusText");
  var sleepGauge = document.getElementById("sleepGauge");
  var strainGauge = document.getElementById("strainGauge");
  var todayTitle = document.getElementById("todayTitle");
  var ovSteps = document.getElementById("ovSteps");
  var ovCal = document.getElementById("ovCal");
  var ovCalUnit = document.getElementById("ovCalUnit");
  var ovDist = document.getElementById("ovDist");
  var ovNote = document.getElementById("ovNote");
  var tabOverview = document.getElementById("tabOverview");
  var tabJournal = document.getElementById("tabJournal");
  var tabSettings = document.getElementById("tabSettings");
  var overviewPanel = document.getElementById("overviewPanel");
  var journalPanel = document.getElementById("journalPanel");
  var journalForm = document.getElementById("journalForm");
  var journalText = document.getElementById("journalText");
  var journalSubmit = document.getElementById("journalSubmit");
  var journalErr = document.getElementById("journalErr");
  var journalList = document.getElementById("journalList");
  var journalEmpty = document.getElementById("journalEmpty");
  var journalCount = document.getElementById("journalCount");
  var settingsPanel = document.getElementById("settingsPanel");
  var profileForm = document.getElementById("profileForm");
  var profAge = document.getElementById("profAge");
  var profSex = document.getElementById("profSex");
  var profHeight = document.getElementById("profHeight");
  var profWeight = document.getElementById("profWeight");
  var profileNote = document.getElementById("profileNote");
  var profileSave = document.getElementById("profileSave");
  var vitals = {
    hrvMs: { card: "ovHrvCard", value: "ovHrv", unit: "ovHrvUnit", fmt: digits(0) },
    restingHr: { card: "ovRhrCard", value: "ovRhr", unit: "ovRhrUnit", fmt: digits(0) },
    sleepHours: { card: "ovSleepCard", value: "ovSleep", unit: null, fmt: formatSleepDuration },
    respRate: { card: "ovRespCard", value: "ovResp", unit: "ovRespUnit", fmt: digits(1) },
    bloodOxygen: { card: "ovSpo2Card", value: "ovSpo2", unit: "ovSpo2Unit", fmt: digits(0) },
    avgHr: { card: "ovHrCard", value: "ovHr", unit: "ovHrUnit", fmt: digits(0) }
  };

  var whoopReady = false;
  var overview = null;
  var current = null;
  var authErrors = {
    access_denied: "Google sign-in was cancelled.",
    state_mismatch: "The sign-in link expired. Please try again.",
    token_exchange_failed: "Google did not complete the sign-in. Please try again.",
    profile_failed: "Google did not share your profile. Please try again.",
    google_not_configured: "Google sign-in is not set up yet.",
    server_error: "Something went wrong on the server. Please try again."
  };

  function digits(count) {
    return function (value) {
      return count === 0 ? String(Math.round(value)) : value.toFixed(count);
    };
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function localDay(d) {
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function formatFriendlyDate(d) {
    var today = new Date();
    var same =
      d.getFullYear() === today.getFullYear() &&
      d.getMonth() === today.getMonth() &&
      d.getDate() === today.getDate();
    var month = d.toLocaleDateString("en-US", { month: "long" });
    if (same) return "Today, " + month + " " + d.getDate();
    var weekday = d.toLocaleDateString("en-US", { weekday: "short" });
    return weekday + ", " + month + " " + d.getDate();
  }

  function formatShortDate(day) {
    var parts = String(day).split("-");
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (Number.isNaN(d.getTime())) return String(day);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }

  function formatSleepDuration(hours) {
    if (hours == null || !Number.isFinite(hours)) return "—";
    var total = Math.max(0, Math.round(hours * 60));
    var h = Math.floor(total / 60);
    var m = total % 60;
    if (h <= 0) return m + "m";
    if (m === 0) return h + "h";
    return h + "h " + m + "m";
  }

  function formatDistance(meters) {
    if (meters >= 1000) return (meters / 1000).toFixed(1) + " km";
    return Math.round(meters) + " m";
  }

  function setCodeError(text) {
    codeErr.textContent = text || "";
    if (text) codeInput.setAttribute("aria-invalid", "true");
    else codeInput.removeAttribute("aria-invalid");
  }

  function showGate() {
    current = null;
    appView.hidden = true;
    who.hidden = true;
    gateView.hidden = false;
  }

  function showApp(user) {
    current = user;
    gateView.hidden = true;
    appView.hidden = false;
    who.hidden = false;
    whoName.textContent = user.email || user.name || "Signed in";
    loadEntries();
    loadJournal();
    loadConnections();
    loadOverview();
    loadProfile();
  }

  function setConnectNote(text, isError) {
    connectNote.textContent = text || "";
    connectNote.classList.toggle("is-error", Boolean(isError));
  }

  function setTabState(tab, on) {
    tab.classList.toggle("is-active", on);
    tab.setAttribute("aria-pressed", String(on));
  }

  function showTab(name) {
    overviewPanel.hidden = name !== "overview";
    journalPanel.hidden = name !== "journal";
    settingsPanel.hidden = name !== "settings";
    setTabState(tabOverview, name === "overview");
    setTabState(tabJournal, name === "journal");
    setTabState(tabSettings, name === "settings");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ---- Profile ----

  function renderProfile(p) {
    if (!p) return;
    profAge.value = p.age == null ? "" : String(p.age);
    profSex.value = p.biologicalSex || "unspecified";
    profHeight.value = p.heightCm == null ? "" : String(p.heightCm);
    profWeight.value = p.weightKg == null ? "" : String(p.weightKg);
    profileNote.classList.remove("is-error");
    profileNote.textContent = p.bmi != null ? "BMI " + p.bmi : "";
  }

  function loadProfile() {
    return fetch("/api/profile", { cache: "no-store" })
      .then(function (r) {
        if (r.status === 401) return null;
        if (!r.ok) throw new Error("profile failed");
        return r.json();
      })
      .then(function (data) {
        if (data && data.profile) renderProfile(data.profile);
      })
      .catch(function () {});
  }

  function profileErrorText(code) {
    if (code === "bad_age") return "Enter an age between 18 and 100.";
    if (code === "bad_height") return "Enter a height between 120 and 230 cm, or leave it blank.";
    if (code === "bad_weight") return "Enter a weight between 30 and 300 kg, or leave it blank.";
    return "Could not save your profile. Try again.";
  }

  // ---- Overview (Home tab) ----

  function polar(cx, cy, r, angleDeg) {
    var rad = ((angleDeg - 90) * Math.PI) / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  }

  function arcPath(cx, cy, r, startAngle, endAngle) {
    var s = polar(cx, cy, r, startAngle);
    var e = polar(cx, cy, r, endAngle);
    var large = endAngle - startAngle <= 180 ? "0" : "1";
    return (
      "M " + s[0].toFixed(2) + " " + s[1].toFixed(2) +
      " A " + r + " " + r + " 0 " + large + " 1 " + e[0].toFixed(2) + " " + e[1].toFixed(2)
    );
  }

  function renderGauge(el, label, score, color, hasData) {
    var size = 132;
    var c = hasData ? color : "#9698a1";
    var clamped = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));
    var filled = Math.round((clamped / 100) * 10);
    var cx = size / 2;
    var cy = size * 0.4;
    var r = size * 0.38;
    var totalArc = 170;
    var startAngle = 360 - totalArc / 2;
    var span = totalArc / 10;
    var gap = 2;
    var paths = "";
    for (var i = 0; i < 10; i++) {
      var a0 = startAngle + i * span;
      var a1 = a0 + span - gap;
      var on = i < filled;
      paths +=
        '<path d="' + arcPath(cx, cy, r, a0, a1) + '" stroke="' + (on ? c : "#e7e8ec") +
        '" stroke-width="6" fill="none" opacity="' + (on ? 1 : 0.55) + '"/>';
    }
    el.innerHTML =
      '<svg viewBox="0 0 ' + size + " " + Math.round(size * 0.52) + '" aria-hidden="true">' + paths + "</svg>" +
      '<span class="gauge-score" style="color:' + c + '">' + clamped + "</span>" +
      '<span class="gauge-label">' + label + "</span>";
    el.setAttribute("aria-label", label + " score " + clamped);
  }

  function setSnap(el, value, formatter, unitEl) {
    var empty = value === null || value === undefined || !Number.isFinite(Number(value));
    el.textContent = empty ? "—" : formatter(Number(value));
    el.classList.toggle("is-empty", empty);
    if (unitEl) unitEl.hidden = empty;
  }

  function setVital(cfg, value) {
    var card = document.getElementById(cfg.card);
    var valueEl = document.getElementById(cfg.value);
    var unitEl = cfg.unit ? document.getElementById(cfg.unit) : null;
    var empty = value === null || value === undefined || !Number.isFinite(Number(value));
    card.classList.toggle("is-empty", empty);
    valueEl.textContent = empty ? "—" : cfg.fmt(Number(value));
    if (unitEl) unitEl.hidden = empty;
  }

  function renderOverview(d) {
    overview = d;
    var hasAny = Boolean(d.day);
    var todayStr = localDay(new Date());
    var isToday = hasAny && d.day === todayStr;
    ovDate.textContent = hasAny && !isToday
      ? "Latest data: " + formatShortDate(d.day)
      : formatFriendlyDate(new Date());
    todayTitle.textContent = hasAny && !isToday ? "Latest day" : "Today";

    renderGauge(sleepGauge, "Sleep", d.sleep.score, "#6b83a5", d.sleep.hasData);
    renderGauge(strainGauge, "Strain", d.strain.score, "#c96d63", d.strain.hasData);

    setSnap(ovSteps, d.today.steps, function (v) {
      return Math.round(v).toLocaleString("en-US");
    });
    setSnap(ovCal, d.today.activeCalories, function (v) {
      return String(Math.round(v));
    }, ovCalUnit);
    setSnap(ovDist, d.today.distanceM, formatDistance);

    setVital(vitals.hrvMs, d.vitals.hrvMs);
    setVital(vitals.restingHr, d.vitals.restingHr);
    setVital(vitals.sleepHours, d.vitals.sleepHours);
    setVital(vitals.respRate, d.vitals.respRate);
    setVital(vitals.bloodOxygen, d.vitals.bloodOxygen);
    setVital(vitals.avgHr, d.vitals.avgHr);
    ovNote.hidden = hasAny;
  }

  function loadOverview() {
    return fetch("/api/overview", { cache: "no-store" })
      .then(function (r) {
        if (r.status === 401) return null;
        if (!r.ok) throw new Error("overview failed");
        return r.json();
      })
      .then(function (data) {
        if (data) renderOverview(data);
      })
      .catch(function () {});
  }

  function syncAll() {
    var providers = overview && overview.connected ? overview.connected.slice() : [];
    if (!providers.length) {
      showTab("settings");
      setConnectNote("Connect Garmin or WHOOP first, then tap sync.", true);
      return;
    }
    ovSync.disabled = true;
    ovSync.classList.add("spinning");
    var total = 0;
    var failed = false;
    var chain = Promise.resolve();
    providers.forEach(function (provider) {
      chain = chain.then(function () {
        var url = provider === "whoop" ? "/api/connect/whoop/sync" : "/api/connect/garmin";
        var payload = provider === "whoop" ? null : { action: "sync" };
        return postJson(url, payload)
          .then(parseResponse)
          .then(function (res) {
            if (res.ok) total += res.body.imported || 0;
            else failed = true;
          })
          .catch(function () {
            failed = true;
          });
      });
    });
    chain.then(function () {
      ovSync.disabled = false;
      ovSync.classList.remove("spinning");
      setConnectNote(
        failed ? "Some data could not sync. Try again." : "Synced. " + total + " items saved.",
        failed
      );
      loadConnections();
      loadEntries();
      loadOverview();
    });
  }

  // ---- Connections ----

  function applyConnections(list, configured) {
    whoopReady = Boolean(configured && configured.whoop);
    var items = list || [];
    ovStatus.classList.toggle("is-on", items.length > 0);
    ovStatus.classList.toggle("is-warn", items.length === 0);
    ovStatusText.textContent = items.length > 0 ? "Connected" : "Not connected";

    var byProvider = {};
    items.forEach(function (c) {
      byProvider[c.provider] = c;
    });
    var w = byProvider.whoop;
    if (w) {
      whoopConnect.hidden = true;
      whoopSync.hidden = false;
      whoopDisconnect.hidden = false;
      whoopSub.textContent =
        (w.account_label ? w.account_label + " · " : "") +
        "Connected" +
        (w.last_sync_at ? " · synced " + formatTime(w.last_sync_at) : "");
    } else {
      whoopConnect.hidden = !whoopReady;
      whoopSync.hidden = true;
      whoopDisconnect.hidden = true;
      whoopSub.textContent = whoopReady
        ? "Sleep, recovery and workouts"
        : "Needs WHOOP developer keys";
    }
    var g = byProvider.garmin;
    if (g) {
      garminForm.hidden = true;
      garminSync.hidden = false;
      garminDisconnect.hidden = false;
      garminSub.textContent =
        "Connected" + (g.last_sync_at ? " · synced " + formatTime(g.last_sync_at) : "");
    } else {
      garminForm.hidden = false;
      garminSync.hidden = true;
      garminDisconnect.hidden = true;
      garminSub.textContent = "Sleep, steps, HRV and workouts";
    }
  }

  function loadConnections() {
    return fetch("/api/connections", { cache: "no-store" })
      .then(function (r) {
        if (r.status === 401) return null;
        if (!r.ok) throw new Error("connections failed");
        return r.json();
      })
      .then(function (data) {
        if (data) applyConnections(data.connections, data.configured);
      })
      .catch(function () {});
  }

  function parseResponse(r) {
    return r.json().then(function (body) {
      return { ok: r.ok, body: body };
    });
  }

  function runSync(url, payload, label, btn) {
    btn.disabled = true;
    setConnectNote("Syncing " + label + "…", false);
    postJson(url, payload)
      .then(parseResponse)
      .then(function (res) {
        btn.disabled = false;
        if (!res.ok) throw new Error("sync failed");
        setConnectNote(label + " synced. " + (res.body.imported || 0) + " items saved.", false);
        loadConnections();
        loadEntries();
        loadOverview();
      })
      .catch(function () {
        btn.disabled = false;
        setConnectNote("Could not sync " + label + ". Try again.", true);
      });
  }

  function runDisconnect(url, payload, label) {
    setConnectNote("Disconnecting " + label + "…", false);
    postJson(url, payload)
      .then(parseResponse)
      .then(function (res) {
        if (!res.ok) throw new Error("disconnect failed");
        setConnectNote(label + " disconnected. Imported items were removed.", false);
        loadConnections();
        loadEntries();
        loadOverview();
      })
      .catch(function () {
        setConnectNote("Could not disconnect " + label + ". Try again.", true);
      });
  }

  function postJson(url, data, method) {
    return fetch(url, {
      method: method || "POST",
      headers: { "Content-Type": "application/json" },
      body: data ? JSON.stringify(data) : undefined
    });
  }

  function formatTime(iso) {
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    try {
      return d.toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit"
      });
    } catch (e) {
      return d.toISOString().slice(0, 16).replace("T", " ");
    }
  }

  // ---- Journal checklist ----

  function setJournalError(text) {
    journalErr.textContent = text || "";
  }

  function journalRequest(method, suffix, payload) {
    return fetch("/api/entries?journal=1" + (suffix || ""), {
      method: method,
      headers: payload ? { "Content-Type": "application/json" } : undefined,
      body: payload ? JSON.stringify(payload) : undefined
    }).then(function (r) {
      if (r.status === 401) {
        showGate();
        return { ok: false, auth: true };
      }
      return r.json().then(function (body) {
        return { ok: r.ok, body: body };
      });
    });
  }

  function renderJournal(items) {
    journalList.textContent = "";
    journalCount.textContent = String(items.length);
    journalEmpty.hidden = items.length > 0;
    items.forEach(function (item) {
      var li = document.createElement("li");
      li.className = "check-item" + (item.done ? " is-done" : "");

      var box = document.createElement("input");
      box.type = "checkbox";
      box.className = "check-box";
      box.checked = Boolean(item.done);
      box.setAttribute("aria-label", "Done: " + item.text);
      box.addEventListener("change", function () {
        var want = box.checked;
        box.disabled = true;
        journalRequest("PATCH", "&id=" + encodeURIComponent(item.id), { done: want })
          .then(function (res) {
            if (res.auth) return;
            box.disabled = false;
            if (!res.ok) {
              box.checked = !want;
              setJournalError("Could not update that task. Try again.");
              return;
            }
            setJournalError("");
            li.classList.toggle("is-done", want);
          })
          .catch(function () {
            box.disabled = false;
            box.checked = !want;
            setJournalError("Could not update that task. Try again.");
          });
      });

      var text = document.createElement("span");
      text.className = "check-text";
      text.textContent = item.text;

      var del = document.createElement("button");
      del.type = "button";
      del.className = "del";
      del.textContent = "Remove";
      del.addEventListener("click", function () {
        del.disabled = true;
        journalRequest("DELETE", "&id=" + encodeURIComponent(item.id))
          .then(function (res) {
            if (res.auth) return;
            if (!res.ok) {
              del.disabled = false;
              setJournalError("Could not remove that task. Try again.");
              return;
            }
            setJournalError("");
            loadJournal();
          })
          .catch(function () {
            del.disabled = false;
            setJournalError("Could not remove that task. Try again.");
          });
      });

      li.appendChild(box);
      li.appendChild(text);
      li.appendChild(del);
      journalList.appendChild(li);
    });
  }

  function loadJournal() {
    return journalRequest("GET")
      .then(function (res) {
        if (res.auth) return;
        if (!res.ok) {
          setJournalError("Could not load your checklist. Try again.");
          return;
        }
        renderJournal((res.body && res.body.items) || []);
      })
      .catch(function () {
        setJournalError("Could not load your checklist. Try again.");
      });
  }

  // ---- Entries ----

  function renderEntries(list) {
    entriesEl.textContent = "";
    countEl.textContent = String(list.length);
    emptyEl.hidden = list.length > 0;
    list.forEach(function (item) {
      var li = document.createElement("li");
      li.className = "entry";

      var chip = document.createElement("span");
      chip.className = "chip";
      chip.textContent = item.kindLabel || item.kind;

      var body = document.createElement("div");
      body.className = "entry-body";
      var p = document.createElement("p");
      p.className = "entry-note" + (item.note ? "" : " is-empty");
      p.textContent = item.note || "No note";
      var time = document.createElement("span");
      time.className = "entry-time";
      var srcName =
        item.source === "whoop" ? "WHOOP" : item.source === "garmin" ? "Garmin" : "";
      time.textContent = formatTime(item.loggedAt) + (srcName ? " · " + srcName : "");
      body.appendChild(p);
      body.appendChild(time);

      var del = document.createElement("button");
      del.type = "button";
      del.className = "del";
      del.textContent = "Delete";
      del.addEventListener("click", function () {
        del.disabled = true;
        postJson("/api/entries?id=" + encodeURIComponent(item.id), null, "DELETE")
          .then(function (r) {
            if (!r.ok) throw new Error("delete failed");
            return loadEntries();
          })
          .catch(function () {
            del.disabled = false;
            entryErr.textContent = "Could not delete that entry. Try again.";
          });
      });

      li.appendChild(chip);
      li.appendChild(body);
      li.appendChild(del);
      entriesEl.appendChild(li);
    });
  }

  function loadEntries() {
    return fetch("/api/entries", { cache: "no-store" })
      .then(function (r) {
        if (r.status === 401) {
          showGate();
          return null;
        }
        if (!r.ok) throw new Error("load failed");
        return r.json();
      })
      .then(function (data) {
        if (data) renderEntries(data.entries || []);
      })
      .catch(function () {
        entryErr.textContent = "Could not load your entries. Check the server status below.";
      });
  }

  function loadMe() {
    return fetch("/api/auth/me", { cache: "no-store" })
      .then(function (r) {
        if (!r.ok) return null;
        return r.json();
      })
      .then(function (data) {
        if (data && data.user) showApp(data.user);
        else showGate();
      })
      .catch(function () {
        showGate();
      });
  }

  function loadHealth() {
    return fetch("/api/health", { cache: "no-store" })
      .then(function (r) {
        return r.json();
      })
      .then(function (h) {
        dot.classList.toggle("ok", Boolean(h.ok));
        statusText.textContent = h.ok
          ? "Server is up. Database is connected."
          : h.db
            ? "Server is up. Database error."
            : "Server is up. Database is not connected yet.";
        googleBtn.hidden = !h.googleAuth;
      })
      .catch(function () {
        statusText.textContent = "Cannot reach the server.";
      });
  }

  // ---- Events ----

  codeForm.addEventListener("submit", function (event) {
    event.preventDefault();
    setCodeError("");
    var value = codeInput.value;
    if (!value.trim()) {
      setCodeError("Type your access code.");
      codeInput.focus();
      return;
    }
    codeSubmit.disabled = true;
    postJson("/api/auth/code", { code: value })
      .then(function (r) {
        return r.json().then(function (body) {
          return { ok: r.ok, body: body };
        });
      })
      .then(function (res) {
        codeSubmit.disabled = false;
        if (!res.ok) {
          if (res.body && res.body.error === "bad_code") {
            setCodeError("That code is not right. Check it and try again.");
          } else if (res.body && res.body.error === "db_not_configured") {
            setCodeError("The server database is not connected yet.");
          } else {
            setCodeError("Something went wrong. Please try again.");
          }
          codeInput.focus();
          codeInput.select();
          return;
        }
        codeInput.value = "";
        showApp(res.body.user);
      })
      .catch(function () {
        codeSubmit.disabled = false;
        setCodeError("Cannot reach the server. Please try again.");
      });
  });

  codeInput.addEventListener("input", function () {
    if (codeInput.getAttribute("aria-invalid") === "true") setCodeError("");
  });

  entryForm.addEventListener("submit", function (event) {
    event.preventDefault();
    entryErr.textContent = "";
    var kind = entryKind.value;
    var note = entryNote.value.trim();
    entrySubmit.disabled = true;
    postJson("/api/entries", { kind: kind, note: note })
      .then(function (r) {
        if (r.status === 401) {
          showGate();
          return null;
        }
        if (!r.ok) throw new Error("save failed");
        return r.json();
      })
      .then(function (data) {
        entrySubmit.disabled = false;
        if (!data) return;
        entryNote.value = "";
        return loadEntries();
      })
      .catch(function () {
        entrySubmit.disabled = false;
        entryErr.textContent = "Could not save that entry. Try again.";
      });
  });

  journalForm.addEventListener("submit", function (event) {
    event.preventDefault();
    setJournalError("");
    var text = journalText.value.trim();
    if (!text) {
      setJournalError("Type a task first.");
      journalText.focus();
      return;
    }
    journalSubmit.disabled = true;
    journalRequest("POST", "", { text: text })
      .then(function (res) {
        journalSubmit.disabled = false;
        if (res.auth) return;
        if (!res.ok) {
          setJournalError("Could not add that task. Try again.");
          return;
        }
        journalText.value = "";
        return loadJournal();
      })
      .catch(function () {
        journalSubmit.disabled = false;
        setJournalError("Could not add that task. Try again.");
      });
  });

  document.getElementById("logout").addEventListener("click", function () {
    fetch("/api/auth/logout", { method: "POST" }).then(function () {
      location.href = "/";
    });
  });

  ovSync.addEventListener("click", function () {
    syncAll();
  });

  ovStatus.addEventListener("click", function () {
    showTab("settings");
  });

  tabOverview.addEventListener("click", function () {
    showTab("overview");
  });

  tabJournal.addEventListener("click", function () {
    showTab("journal");
  });

  tabSettings.addEventListener("click", function () {
    showTab("settings");
  });

  profileForm.addEventListener("submit", function (event) {
    event.preventDefault();
    function fieldError(message, input) {
      profileNote.textContent = message;
      profileNote.classList.add("is-error");
      if (input) input.focus();
    }
    var ageText = profAge.value.trim();
    var heightText = profHeight.value.trim();
    var weightText = profWeight.value.trim();
    var age = ageText === "" ? null : Number(ageText);
    var heightCm = heightText === "" ? null : Number(heightText);
    var weightKg = weightText === "" ? null : Number(weightText);
    if (age !== null && (!Number.isInteger(age) || age < 18 || age > 100)) {
      fieldError("Enter an age between 18 and 100.", profAge);
      return;
    }
    if (heightCm !== null && (!Number.isFinite(heightCm) || heightCm < 120 || heightCm > 230)) {
      fieldError("Enter a height between 120 and 230 cm, or leave it blank.", profHeight);
      return;
    }
    if (weightKg !== null && (!Number.isFinite(weightKg) || weightKg < 30 || weightKg > 300)) {
      fieldError("Enter a weight between 30 and 300 kg, or leave it blank.", profWeight);
      return;
    }
    profileSave.disabled = true;
    profileNote.classList.remove("is-error");
    profileNote.textContent = "Saving…";
    postJson("/api/profile", {
      age: age,
      biologicalSex: profSex.value,
      heightCm: heightCm,
      weightKg: weightKg
    })
      .then(parseResponse)
      .then(function (res) {
        profileSave.disabled = false;
        if (!res.ok) {
          profileNote.textContent = profileErrorText(res.body && res.body.error);
          profileNote.classList.add("is-error");
          return;
        }
        renderProfile(res.body.profile);
        profileNote.textContent =
          "Saved." + (res.body.profile && res.body.profile.bmi != null ? " BMI " + res.body.profile.bmi + "." : "");
      })
      .catch(function () {
        profileSave.disabled = false;
        profileNote.textContent = "Could not save your profile. Try again.";
        profileNote.classList.add("is-error");
      });
  });

  whoopSync.addEventListener("click", function () {
    runSync("/api/connect/whoop/sync", null, "WHOOP", whoopSync);
  });

  whoopDisconnect.addEventListener("click", function () {
    runDisconnect("/api/connect/whoop/disconnect", null, "WHOOP");
  });

  garminForm.addEventListener("submit", function (event) {
    event.preventDefault();
    var key = garminKey.value.trim();
    if (key.length < 10) {
      setConnectNote("Paste your Garmin personal API key first.", true);
      return;
    }
    garminConnect.disabled = true;
    setConnectNote("Checking your Garmin key…", false);
    postJson("/api/connect/garmin", { action: "connect", apiKey: key })
      .then(parseResponse)
      .then(function (res) {
        garminConnect.disabled = false;
        if (!res.ok) {
          setConnectNote(
            res.body && res.body.error === "bad_key"
              ? "Garmin did not accept that key."
              : "Could not connect Garmin. Try again.",
            true
          );
          return;
        }
        garminKey.value = "";
        setConnectNote(
          "Garmin connected. " + (res.body.imported || 0) + " items saved.",
          false
        );
        loadConnections();
        loadEntries();
        loadOverview();
      })
      .catch(function () {
        garminConnect.disabled = false;
        setConnectNote("Could not connect Garmin. Try again.", true);
      });
  });

  garminSync.addEventListener("click", function () {
    runSync("/api/connect/garmin", { action: "sync" }, "Garmin", garminSync);
  });

  garminDisconnect.addEventListener("click", function () {
    runDisconnect("/api/connect/garmin", { action: "disconnect" }, "Garmin");
  });

  // ---- Startup ----

  showTab("overview");
  renderGauge(sleepGauge, "Sleep", 0, "#6b83a5", false);
  renderGauge(strainGauge, "Strain", 0, "#c96d63", false);
  renderOverview({
    day: null,
    today: { steps: null, activeCalories: null, distanceM: null },
    sleep: { score: 0, hasData: false },
    strain: { score: 0, hasData: false },
    vitals: {
      hrvMs: null,
      restingHr: null,
      sleepHours: null,
      respRate: null,
      bloodOxygen: null,
      avgHr: null
    }
  });

  // A code passed from the landing page signs this browser in once.
  var params = new URLSearchParams(location.search);
  var incomingCode = params.get("code");
  var authError = params.get("auth_error");
  var connectedParam = params.get("connected");
  var connectError = params.get("connect_error");
  if (authError) {
    history.replaceState(null, "", "/");
    setCodeError(authErrors[authError] || "Sign-in failed. Please try again.");
  }
  if (connectedParam === "whoop") {
    setConnectNote("WHOOP is connected.", false);
  }
  if (connectError) {
    var connectErrors = {
      whoop_not_configured: "WHOOP keys are not set yet.",
      access_denied: "WHOOP sign-in was cancelled.",
      state_mismatch: "The WHOOP sign-in link expired. Try again.",
      token_failed: "WHOOP did not complete the sign-in. Try again.",
      signin_required: "Sign in to Akosian first."
    };
    setConnectNote(
      connectErrors[connectError] || "Could not connect that service. Try again.",
      true
    );
  }
  if (connectedParam || connectError) {
    var cleanParams = new URLSearchParams(location.search);
    cleanParams.delete("connected");
    cleanParams.delete("synced");
    cleanParams.delete("connect_error");
    var rest = cleanParams.toString();
    history.replaceState(null, "", "/" + (rest ? "?" + rest : ""));
  }

  loadHealth();

  if (incomingCode) {
    history.replaceState(null, "", "/");
    postJson("/api/auth/code", { code: incomingCode })
      .then(function (r) {
        return r.json().then(function (body) {
          return { ok: r.ok, body: body };
        });
      })
      .then(function (res) {
        if (res.ok && res.body && res.body.user) {
          showApp(res.body.user);
          return;
        }
        if (res.body && res.body.error === "bad_code") {
          setCodeError("That code is not right. Check it and try again.");
        }
        loadMe();
      })
      .catch(function () {
        loadMe();
      });
  } else {
    loadMe();
  }
})();
