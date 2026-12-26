(function () {
var journalHost = {};

function hostShowGate() {
if (journalHost.showGate) journalHost.showGate();
}

var journalMonth = document.getElementById("journalMonth");
var journalErr = document.getElementById("journalErr");
var journalForm = document.getElementById("journalForm");
var journalInput = document.getElementById("journalInput");
var journalAdd = document.getElementById("journalAdd");
var journalAddErr = document.getElementById("journalAddErr");
var journalMarkAll = document.getElementById("journalMarkAll");
var journalSave = document.getElementById("journalSave");
var journalTodayStatus = document.getElementById("journalTodayStatus");
var journalWeek = document.getElementById("journalWeek");
var journalConsistencyPct = document.getElementById("journalConsistencyPct");
var journalBars = document.getElementById("journalBars");
var journalConsistencyNote = document.getElementById("journalConsistencyNote");
var journalDayTitle = document.getElementById("journalDayTitle");
var journalList = document.getElementById("journalList");
var journalNoHabits = document.getElementById("journalNoHabits");
var journalAutoHint = document.getElementById("journalAutoHint");

function pad2(n) {
return n < 10 ? "0" + n : String(n);
}

function localDay(d) {
return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
}

function formatShortDate(day) {
var parts = String(day).split("-");
var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
if (Number.isNaN(d.getTime())) return String(day);
return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// ---- Journal checklist ----

var journal = {
date: null,
weekStart: null,
log: null,
auto: {},
habits: [],
pending: [],
week: [],
loaded: false,
busy: false
};

function listItems() {
return journal.habits.concat(journal.pending);
}

function itemDone(h) {
return h.pending ? Boolean(h.done) : habitDone(h);
}

function parseDayKey(key) {
var p = String(key || "").split("-");
return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
}

function shiftDay(key, count) {
var d = parseDayKey(key);
d.setDate(d.getDate() + count);
return localDay(d);
}

function journalTz() {
return -new Date().getTimezoneOffset();
}

function setJournalError(text) {
journalErr.textContent = text || "";
}

function setAddError(text) {
journalAddErr.textContent = text || "";
}

function journalRequest(method, suffix, payload) {
return fetch("/api/entries?journal=1" + (suffix || ""), {
method: method,
headers: payload ? { "Content-Type": "application/json" } : undefined,
body: payload ? JSON.stringify(payload) : undefined
}).then(function (r) {
if (r.status === 401) {
hostShowGate();
return { ok: false, auth: true };
}
return r.json().then(function (body) {
return { ok: r.ok, body: body, status: r.status };
});
});
}

function applyJournalDay(data) {
journal.log = data.log;
journal.auto = data.auto || {};
journal.habits = data.habits || [];
journal.week = data.week || [];
journal.date = data.date;
journal.loaded = true;
renderJournal();
}

function selectJournalDay(dayKey) {
var today = localDay(new Date());
var prevDate = journal.date;
var key = dayKey || journal.date || today;
if (key > today) return Promise.resolve();
journal.date = key;
journal.weekStart = shiftDay(today, -3);
return journalRequest(
"GET",
"&date=" + encodeURIComponent(key) + "&weekStart=" + journal.weekStart + "&tz=" + journalTz()
)
.then(function (res) {
if (res.auth) return;
if (!res.ok) {
journal.date = prevDate;
setJournalError("Could not load your journal. Try again.");
return;
}
setJournalError("");
applyJournalDay(res.body);
})
.catch(function () {
journal.date = prevDate;
setJournalError("Could not load your journal. Try again.");
});
}

function loadJournal() {
return selectJournalDay(localDay(new Date()));
}

function habitDone(h) {
if (!journal.log) return false;
if (h.type === "counter") {
var v = (journal.log.counters && journal.log.counters[h.id]) || 0;
return v >= (h.target || 1);
}
if (h.type === "measure") {
return ((journal.log.counters && journal.log.counters[h.id]) || 0) > 0;
}
return Boolean(journal.log.completed && journal.log.completed[h.id] === true);
}

function habitScoreLocal(log) {
if (!log || !journal.habits.length) return 0;
var total = 0;
journal.habits.forEach(function (h) {
if (h.type === "counter") {
var v = (log.counters && log.counters[h.id]) || 0;
total += Math.min(Math.max(v / (h.target || 1), 0), 1);
} else if (h.type === "measure") {
total += ((log.counters && log.counters[h.id]) || 0) > 0 ? 1 : 0;
} else {
total += log.completed && log.completed[h.id] === true ? 1 : 0;
}
});
return total / journal.habits.length;
}

// Every item is a plain checkbox. Counter and amount items store their target
// value when checked and zero when unchecked.
function donePatch(h, next) {
if (h.type === "counter") return { habitId: h.id, counter: next ? h.target || 1 : 0 };
if (h.type === "measure") return { habitId: h.id, counter: next ? 1 : 0 };
return { habitId: h.id, completed: next };
}

function patchJournal(payload) {
if (journal.busy) return;
journal.busy = true;
setJournalError("");
journalRequest(
"PATCH",
"&date=" + encodeURIComponent(journal.date) + "&tz=" + journalTz(),
payload
)
.then(function (res) {
journal.busy = false;
if (res.auth) return;
if (!res.ok) {
setJournalError("Could not save that. Try again.");
renderJournal();
return;
}
journal.log = res.body.log;
journal.auto = res.body.auto || {};
renderJournal();
})
.catch(function () {
journal.busy = false;
setJournalError("Could not save that. Try again.");
renderJournal();
});
}

function addItem(label) {
if (journal.busy) return;
setAddError("");
setJournalError("");
var customCount =
journal.habits.filter(function (h) { return h.custom; }).length + journal.pending.length;
if (customCount >= 25) {
setAddError("You can have up to 25 of your own items.");
return;
}
journal.pending.push({
id: "pending_" + Date.now().toString(36) + journal.pending.length,
label: label,
done: false,
pending: true
});
journalInput.value = "";
renderJournal();
}

function savePending() {
if (journal.busy || !journal.pending.length) return;
journal.busy = true;
setAddError("");
setJournalError("");
renderJournal();
var queue = journal.pending.slice();
var claimed = {};
var failed = false;
var chain = Promise.resolve();
queue.forEach(function (item) {
chain = chain.then(function () {
if (failed) return;
return journalRequest("POST", "&habits=1", {
action: "create",
label: item.label,
category: "daytime",
type: "binary"
}).then(function (res) {
if (res.auth) {
failed = true;
return;
}
if (!res.ok) {
failed = true;
setAddError(
res.body && res.body.error === "too_many_custom"
? "You can have up to 25 of your own items."
: "Could not save your items. Try again."
);
return;
}
var saved = (res.body && res.body.habits) || [];
var created = null;
saved.forEach(function (h) {
if (
!created &&
h.custom &&
h.label === item.label &&
!claimed[h.id] &&
!journal.habits.some(function (x) { return x.id === h.id; })
) {
created = h;
}
});
if (created) claimed[created.id] = true;
journal.pending = journal.pending.filter(function (p) {
return p.id !== item.id;
});
if (!item.done || !created) return;
return journalRequest(
"PATCH",
"&date=" + encodeURIComponent(journal.date) + "&tz=" + journalTz(),
donePatch(created, true)
).then(function (pres) {
if (pres.auth) {
failed = true;
return;
}
if (!pres.ok) {
failed = true;
setJournalError("Could not save that. Try again.");
}
});
});
});
});
chain
.then(function () {
journal.busy = false;
return selectJournalDay(journal.date);
})
.catch(function () {
journal.busy = false;
setJournalError("Could not save your items. Try again.");
renderJournal();
});
}

function removeItem(h) {
if (journal.busy) return;
if (h.pending) {
journal.pending = journal.pending.filter(function (p) {
return p.id !== h.id;
});
setJournalError("");
renderJournal();
return;
}
journal.busy = true;
setJournalError("");
var suffix = "&habits=1&id=" + encodeURIComponent(h.id) + (h.custom ? "&delete=1" : "");
journalRequest("DELETE", suffix)
.then(function (res) {
journal.busy = false;
if (res.auth) return;
if (!res.ok) {
setJournalError("Could not remove that item. Try again.");
renderJournal();
return;
}
return selectJournalDay(journal.date);
})
.catch(function () {
journal.busy = false;
setJournalError("Could not remove that item. Try again.");
renderJournal();
});
}

function markAllDone() {
if (journal.busy) return;
var pending = listItems().filter(function (h) {
return !itemDone(h);
});
if (!pending.length) return;
var savedPending = pending.filter(function (h) {
return !h.pending;
});
pending.forEach(function (h) {
if (h.pending) h.done = true;
});
if (!savedPending.length) {
renderJournal();
return;
}
journal.busy = true;
setJournalError("");
renderJournal();
var failed = false;
var chain = Promise.resolve();
savedPending.forEach(function (h) {
chain = chain.then(function () {
if (failed) return;
return journalRequest(
"PATCH",
"&date=" + encodeURIComponent(journal.date) + "&tz=" + journalTz(),
donePatch(h, true)
).then(function (res) {
if (res.auth) {
failed = true;
return;
}
if (!res.ok) {
failed = true;
setJournalError("Could not save that. Try again.");
return;
}
journal.log = res.body.log;
journal.auto = res.body.auto || {};
});
});
});
chain
.then(function () {
journal.busy = false;
return selectJournalDay(journal.date);
})
.catch(function () {
journal.busy = false;
setJournalError("Could not save that. Try again.");
renderJournal();
});
}

function scoreForDay(day) {
if (day === journal.date) return habitScoreLocal(journal.log);
var hit = null;
journal.week.forEach(function (w) {
if (w.date === day) hit = w;
});
return hit ? Number(hit.score) || 0 : 0;
}

function autoBadge() {
var span = document.createElement("span");
span.className = "j-auto";
span.textContent = "auto";
span.title = "Filled from your log or health data";
return span;
}

function renderJournalHeader() {
var todayKey = localDay(new Date());
var selectedIsToday = journal.date === todayKey;
journalMonth.textContent =
"Week of " + formatShortDate(journal.weekStart) + " – " +
formatShortDate(shiftDay(journal.weekStart, 6));
journalDayTitle.textContent = selectedIsToday
? "Today's checklist"
: parseDayKey(journal.date).toLocaleDateString("en-US", {
weekday: "long",
month: "short",
day: "numeric"
});
var items = listItems();
var done = 0;
items.forEach(function (h) {
if (itemDone(h)) done += 1;
});
if (!items.length) {
journalTodayStatus.textContent = "No items";
} else {
journalTodayStatus.textContent =
done + " of " + items.length +
(selectedIsToday ? " today" : " on " + formatShortDate(journal.date));
}
var anyAuto = journal.habits.some(function (h) {
return habitDone(h) && journal.auto[h.id];
});
journalAutoHint.hidden = !anyAuto;
journalMarkAll.disabled = journal.busy || !items.length || done === items.length;
journalSave.disabled = journal.busy || !journal.pending.length;
}

function renderJournalWeek() {
journalWeek.textContent = "";
var todayKey = localDay(new Date());
for (var i = 0; i < 7; i++) {
(function (i) {
var day = shiftDay(journal.weekStart, i);
var d = parseDayKey(day);
var isToday = day === todayKey;
var isFuture = day > todayKey;
var score = Math.max(0, Math.min(1, scoreForDay(day)));
var btn = document.createElement("button");
btn.type = "button";
btn.className =
"j-day" + (isToday ? " is-today" : "") + (day === journal.date ? " is-selected" : "");
btn.disabled = isFuture;
btn.setAttribute("aria-pressed", String(day === journal.date));
btn.setAttribute(
"aria-label",
d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }) +
(isFuture ? ", future day" : ", " + Math.round(score * 100) + "% complete")
);
var fill = document.createElement("span");
fill.className = "j-day-fill";
fill.style.height = Math.round(score * 100) + "%";
var name = document.createElement("span");
name.className = "j-day-name";
name.textContent = d.toLocaleDateString("en-US", { weekday: "short" }).slice(0, 3);
var num = document.createElement("span");
num.className = "j-day-num";
num.textContent = String(d.getDate());
btn.appendChild(fill);
btn.appendChild(name);
btn.appendChild(num);
btn.addEventListener("click", function () {
if (isFuture || journal.busy || journal.date === day) return;
selectJournalDay(day);
});
journalWeek.appendChild(btn);
})(i);
}
}

function renderJournalConsistency() {
var todayKey = localDay(new Date());
var pcts = [];
journalBars.textContent = "";
for (var i = 0; i < 7; i++) {
(function (i) {
var day = shiftDay(journal.weekStart, i);
var d = parseDayKey(day);
var isFuture = day > todayKey;
var score = isFuture ? 0 : Math.max(0, Math.min(1, scoreForDay(day)));
if (!isFuture) pcts.push(score);
var bar = document.createElement("span");
bar.className =
"j-bar" + (day === todayKey ? " is-today" : "") + (isFuture ? " is-future" : "");
bar.title =
d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) +
" · " +
Math.round(score * 100) +
"%";
var fill = document.createElement("span");
fill.className = "j-bar-fill";
fill.style.height = Math.max(4, Math.round(score * 100)) + "%";
bar.appendChild(fill);
journalBars.appendChild(bar);
})(i);
}
var avg = pcts.length
? pcts.reduce(function (a, b) {
return a + b;
}, 0) / pcts.length
: 0;
journalConsistencyPct.textContent = Math.round(avg * 100) + "%";
journalConsistencyNote.textContent = listItems().length
? "Average completion over the last 7 days."
: "Add items to start your consistency.";
}

function renderHabitRow(h) {
var done = itemDone(h);
var row = document.createElement("div");
row.className = "j-row" + (done ? " is-done" : "") + (h.pending ? " is-pending" : "");
row.setAttribute("data-habit", h.id);

var hit = document.createElement("label");
hit.className = "j-hit";

var check = document.createElement("input");
check.type = "checkbox";
check.className = "j-check";
check.checked = done;
check.disabled = journal.busy;
check.setAttribute("aria-label", h.label);
check.addEventListener("change", function () {
if (journal.busy) return;
if (h.pending) {
h.done = check.checked;
renderJournal();
return;
}
patchJournal(donePatch(h, check.checked));
});

var label = document.createElement("span");
label.className = "j-label";
label.textContent = h.label;

hit.appendChild(check);
hit.appendChild(label);
row.appendChild(hit);
if (done && journal.auto[h.id]) row.appendChild(autoBadge());

var remove = document.createElement("button");
remove.type = "button";
remove.className = "j-remove";
remove.textContent = "×";
remove.disabled = journal.busy;
remove.title = "Remove";
remove.setAttribute("aria-label", "Remove " + h.label);
remove.addEventListener("click", function () {
removeItem(h);
});
row.appendChild(remove);
return row;
}

function renderJournalHabits() {
journalList.textContent = "";
var items = listItems();
journalNoHabits.hidden = items.length > 0;
items.forEach(function (h) {
journalList.appendChild(renderHabitRow(h));
});
}

function renderJournal() {
if (!journal.log) return;
renderJournalHeader();
renderJournalWeek();
renderJournalConsistency();
renderJournalHabits();
}

journalForm.addEventListener("submit", function (event) {
event.preventDefault();
setAddError("");
var label = journalInput.value.trim();
if (!label) {
setAddError("Type an item name.");
journalInput.focus();
return;
}
addItem(label);
});

journalMarkAll.addEventListener("click", markAllDone);
journalSave.addEventListener("click", savePending);

window.AkosianJournal = {
configure: function (options) {
journalHost = options || {};
},
load: loadJournal,
selectDay: function (dayKey) {
return selectJournalDay(dayKey || journal.date || localDay(new Date()));
},
state: journal,
api: {
request: journalRequest,
setError: setJournalError
}
};
})();
