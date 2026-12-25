(function () {
var journalHost = {};

function hostShowGate() {
if (journalHost.showGate) journalHost.showGate();
}

var journalMonth = document.getElementById("journalMonth");
var journalErr = document.getElementById("journalErr");
var journalTodayStatus = document.getElementById("journalTodayStatus");
var journalWeek = document.getElementById("journalWeek");
var journalConsistencyPct = document.getElementById("journalConsistencyPct");
var journalBars = document.getElementById("journalBars");
var journalConsistencyNote = document.getElementById("journalConsistencyNote");
var journalDayTitle = document.getElementById("journalDayTitle");
var journalDayCard = document.getElementById("journalDayCard");
var journalNightWrap = document.getElementById("journalNightWrap");
var journalNightCard = document.getElementById("journalNightCard");
var journalNightRange = document.getElementById("journalNightRange");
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

// ---- Journal habit checklist ----

var journal = {
date: null,
weekStart: null,
log: null,
auto: {},
habits: [],
week: [],
loaded: false,
busy: false,
editorOpen: false
};
var editorRender = null;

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

function toggleHabit(h, next) {
// Everything is a simple checkbox. Counter and amount habits store their
// target value when checked and zero when unchecked.
if (h.type === "binary") patchJournal({ habitId: h.id, completed: next });
else if (h.type === "counter") patchJournal({ habitId: h.id, counter: next ? h.target || 1 : 0 });
else patchJournal({ habitId: h.id, counter: next ? 1 : 0 });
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
var done = 0;
journal.habits.forEach(function (h) {
if (habitDone(h)) done += 1;
});
if (!journal.habits.length) {
journalTodayStatus.textContent = "No habits";
} else {
journalTodayStatus.textContent =
done + " of " + journal.habits.length +
(selectedIsToday ? " today" : " on " + formatShortDate(journal.date));
}
var anyAuto = journal.habits.some(function (h) {
return habitDone(h) && journal.auto[h.id];
});
journalAutoHint.hidden = !anyAuto;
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
journalConsistencyNote.textContent = journal.habits.length
? "Average habit completion over the last 7 days."
: "Add habits to start your consistency.";
}

function renderHabitRow(h) {
var done = habitDone(h);
var row = document.createElement("label");
row.className = "j-row" + (done ? " is-done" : "");
row.setAttribute("data-habit", h.id);

var emoji = document.createElement("span");
emoji.className = "j-emoji";
emoji.textContent = h.emoji || "•";
emoji.setAttribute("aria-hidden", "true");

var label = document.createElement("span");
label.className = "j-label";
label.textContent = h.label;

row.appendChild(emoji);
row.appendChild(label);
if (done && journal.auto[h.id]) row.appendChild(autoBadge());

var check = document.createElement("input");
check.type = "checkbox";
check.className = "j-check";
check.checked = done;
check.disabled = journal.busy;
check.setAttribute("aria-label", h.label);
check.addEventListener("change", function () {
if (journal.busy) return;
toggleHabit(h, check.checked);
});
row.appendChild(check);
return row;
}

function renderJournalHabits() {
journalDayCard.textContent = "";
journalNightCard.textContent = "";
journalNoHabits.hidden = journal.habits.length > 0;

var day = journal.habits.filter(function (h) {
return h.category !== "nighttime";
});
var night = journal.habits.filter(function (h) {
return h.category === "nighttime";
});

day.forEach(function (h) {
journalDayCard.appendChild(renderHabitRow(h));
});

journalNightWrap.hidden = night.length === 0;
if (night.length) {
night.forEach(function (h) {
journalNightCard.appendChild(renderHabitRow(h));
});
journalNightRange.textContent =
formatShortDate(journal.date) + " – " + formatShortDate(shiftDay(journal.date, 1));
}
}

function renderJournal() {
if (!journal.log) return;
renderJournalHeader();
renderJournalWeek();
renderJournalConsistency();
renderJournalHabits();
if (editorRender) editorRender();
}

window.AkosianJournal = {
configure: function (options) {
journalHost = options || {};
},
setEditor: function (fn) {
editorRender = fn;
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
