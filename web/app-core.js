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
var connectNote = document.getElementById("connectNote");
var tabOverview = document.getElementById("tabOverview");
var tabJournal = document.getElementById("tabJournal");
var tabSettings = document.getElementById("tabSettings");
var overviewPanel = document.getElementById("overviewPanel");
var settingsPanel = document.getElementById("settingsPanel");
var profileForm = document.getElementById("profileForm");
var profAge = document.getElementById("profAge");
var profSex = document.getElementById("profSex");
var profHeight = document.getElementById("profHeight");
var profWeight = document.getElementById("profWeight");
var profileNote = document.getElementById("profileNote");
var profileSave = document.getElementById("profileSave");
var current = null;
var authErrors = {
access_denied: "Google sign-in was cancelled.",
state_mismatch: "The sign-in link expired. Please try again.",
token_exchange_failed: "Google did not complete the sign-in. Please try again.",
profile_failed: "Google did not share your profile. Please try again.",
google_not_configured: "Google sign-in is not set up yet.",
server_error: "Something went wrong on the server. Please try again."
};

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

function parseResponse(r) {
return r.json().then(function (body) {
return { ok: r.ok, body: body };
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
window.AkosianJournal.load();
window.AkosianOverview.loadConnections();
window.AkosianOverview.load();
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

document.getElementById("logout").addEventListener("click", function () {
fetch("/api/auth/logout", { method: "POST" }).then(function () {
location.href = "/";
});
});

tabOverview.addEventListener("click", function () {
showTab("overview");
});

tabJournal.addEventListener("click", function () {
showTab("journal");
window.AkosianJournal.selectDay();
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

// ---- Startup ----

showTab("overview");
window.AkosianJournal.configure({ showGate: showGate });
window.AkosianOverview.configure({
setConnectNote: setConnectNote,
showTab: showTab,
refresh: function () {
loadEntries();
window.AkosianJournal.load();
}
});
window.AkosianOverview.init();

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
