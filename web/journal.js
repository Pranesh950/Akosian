(function () {
var journalHost = {};

function hostShowGate() {
if (journalHost.showGate) journalHost.showGate();
}

var journalPanel = document.getElementById("journalPanel");
var journalMonth = document.getElementById("journalMonth");
var journalEditHabits = document.getElementById("journalEditHabits");
var journalEditor = document.getElementById("journalEditor");
var journalEditorClose = document.getElementById("journalEditorClose");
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
var habitSearch = document.getElementById("habitSearch");
var habitLibrary = document.getElementById("habitLibrary");
var habitForm = document.getElementById("habitForm");
var habitEmoji = document.getElementById("habitEmoji");
var habitLabel = document.getElementById("habitLabel");
var habitType = document.getElementById("habitType");
var habitTargetWrap = document.getElementById("habitTargetWrap");
var habitTarget = document.getElementById("habitTarget");
var habitUnitWrap = document.getElementById("habitUnitWrap");
var habitUnit = document.getElementById("habitUnit");
var habitCategory = document.getElementById("habitCategory");
var habitCreate = document.getElementById("habitCreate");
var habitErr = document.getElementById("habitErr");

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

// ---- Journal (modelled on the Akosian phone app Journal tab) ----

var MOOD_EMOJI = ["😞", "🙁", "😐", "🙂", "😊"];
var HABIT_TYPE_LABEL = { binary: "Yes / No", counter: "Counter", measure: "Amount" };
var journal = {
date: null,
weekStart: null,
log: null,
auto: {},
habits: [],
week: [],
library: [],
emojis: [],
loaded: false,
busy: false,
measureEditId: null,
editorOpen: false,
search: ""
};
var editorRender = null;

function roundJournal(value, dp) {
var f = Math.pow(10, dp);
return Math.round(value * f) / f;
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
journal.library = data.library || [];
journal.emojis = data.emojis || [];
journal.date = data.date;
journal.loaded = true;
journal.measureEditId = null;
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

function habitValue(h) {
if (!journal.log) return 0;
if (h.type === "binary") {
if (!journal.log.completed) return undefined;
return journal.log.completed[h.id];
}
return (journal.log.counters && journal.log.counters[h.id]) || 0;
}

function habitIsDone(h) {
if (h.type === "counter") return habitValue(h) >= (h.target || 1);
if (h.type === "measure") return habitValue(h) > 0;
return habitValue(h) === true;
}

function habitMetaText(h) {
if (h.type === "counter") return HABIT_TYPE_LABEL.counter + " · target " + (h.target || 1);
if (h.type === "measure") return HABIT_TYPE_LABEL.measure + (h.unit ? " · " + h.unit : "");
return HABIT_TYPE_LABEL.binary;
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
journal.measureEditId = null;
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

function formatHydration(value) {
var v = Number(value) || 0;
if (v <= 0) return "—";
var text = roundJournal(v, 1);
return text + (text === 1 ? " cup" : " cups");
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
? "Today's entries"
: parseDayKey(journal.date).toLocaleDateString("en-US", {
weekday: "long",
month: "short",
day: "numeric"
});
var done = 0;
journal.habits.forEach(function (h) {
if (habitIsDone(h)) done += 1;
});
if (!journal.habits.length) {
journalTodayStatus.textContent = "No habits";
} else {
journalTodayStatus.textContent =
done + " of " + journal.habits.length +
(selectedIsToday ? " today" : " on " + formatShortDate(journal.date));
}
var anyAuto = journal.habits.some(function (h) {
if (!journal.auto[h.id]) return false;
if (h.type === "binary") return habitValue(h) === true;
return habitValue(h) > 0;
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
var row = document.createElement("div");
row.className = "j-row" + (habitIsDone(h) ? " is-done" : "");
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

if (h.type === "binary") {
var state = habitValue(h);
if (state === true && journal.auto[h.id]) row.appendChild(autoBadge());
var ctrl = document.createElement("div");
ctrl.className = "j-ctrl";

var no = document.createElement("button");
no.type = "button";
no.className = "j-tri" + (state === false ? " is-no" : "");
no.textContent = "✕";
no.setAttribute("aria-label", "Not done: " + h.label);
no.setAttribute("aria-pressed", String(state === false));
no.addEventListener("click", function () {
patchJournal({ habitId: h.id, completed: state === false ? null : false });
});

var yes = document.createElement("button");
yes.type = "button";
yes.className = "j-tri" + (state === true ? " is-yes" : "");
yes.textContent = "✓";
yes.setAttribute("aria-label", "Done: " + h.label);
yes.setAttribute("aria-pressed", String(state === true));
yes.addEventListener("click", function () {
patchJournal({ habitId: h.id, completed: state === true ? null : true });
});

ctrl.appendChild(no);
ctrl.appendChild(yes);
row.appendChild(ctrl);
return row;
}

if (h.type === "counter") {
var value = habitValue(h);
var target = h.target || 1;
var complete = value >= target;
if (value > 0 && journal.auto[h.id]) row.appendChild(autoBadge());

var stepper = document.createElement("div");
stepper.className = "j-stepper";

var minus = document.createElement("button");
minus.type = "button";
minus.className = "j-step";
minus.textContent = "−";
minus.disabled = value <= 0 || journal.busy;
minus.setAttribute("aria-label", "Decrease " + h.label);
minus.addEventListener("click", function () {
patchJournal({ habitId: h.id, counter: Math.max(0, value - 1) });
});

var track = document.createElement("span");
track.className = "j-track" + (complete ? " is-complete" : "");
var fill = document.createElement("span");
fill.className = "j-track-fill";
fill.style.width = Math.min(100, Math.round((value / target) * 100)) + "%";
var text = document.createElement("span");
text.className = "j-track-text";
text.textContent = value + " / " + target;
track.appendChild(fill);
track.appendChild(text);

var plus = document.createElement("button");
plus.type = "button";
plus.className = "j-step plus";
plus.textContent = "+";
plus.disabled = journal.busy;
plus.setAttribute("aria-label", "Increase " + h.label);
plus.addEventListener("click", function () {
patchJournal({ habitId: h.id, counter: value + 1 });
});

stepper.appendChild(minus);
stepper.appendChild(track);
stepper.appendChild(plus);
row.appendChild(stepper);
return row;
}

// Measure habit: tap the value to type it in.
var mval = habitValue(h);
var dp = h.decimals || 0;
var display = mval > 0 ? Number(mval).toFixed(dp) : "—";
if (mval > 0 && journal.auto[h.id]) row.appendChild(autoBadge());

if (journal.measureEditId === h.id) {
var form = document.createElement("form");
form.className = "j-measure-form";
var input = document.createElement("input");
input.type = "number";
input.inputMode = "decimal";
input.min = "0";
input.step = String(h.step || 1);
input.value = mval > 0 ? String(mval) : "";
input.setAttribute("aria-label", h.label + " amount" + (h.unit ? " in " + h.unit : ""));
var unit = document.createElement("span");
unit.className = "j-measure-unit";
unit.textContent = h.unit || "";
var save = document.createElement("button");
save.type = "submit";
save.className = "btn small primary";
save.textContent = "Save";
var cancel = document.createElement("button");
cancel.type = "button";
cancel.className = "btn small";
cancel.textContent = "Cancel";
cancel.addEventListener("click", function () {
journal.measureEditId = null;
renderJournal();
});
form.appendChild(input);
form.appendChild(unit);
form.appendChild(save);
form.appendChild(cancel);
form.addEventListener("submit", function (event) {
event.preventDefault();
var raw = input.value.trim();
if (raw === "") {
journal.measureEditId = null;
renderJournal();
return;
}
var number = Number(raw);
if (!isFinite(number) || number < 0) {
setJournalError("Enter a number of 0 or more.");
input.focus();
return;
}
patchJournal({ habitId: h.id, counter: number });
});
input.addEventListener("keydown", function (event) {
if (event.key === "Escape") {
journal.measureEditId = null;
renderJournal();
}
});
row.appendChild(form);
setTimeout(function () {
input.focus();
input.select();
}, 0);
return row;
}

var editBtn = document.createElement("button");
editBtn.type = "button";
editBtn.className = "j-measure";
editBtn.setAttribute(
"aria-label",
"Edit " + h.label + (mval > 0 ? ": " + display + " " + (h.unit || "") : ", not set")
);
var valSpan = document.createElement("span");
valSpan.className = "j-measure-val";
valSpan.textContent = display;
editBtn.appendChild(valSpan);
if (mval > 0 && h.unit) {
var unitSpan = document.createElement("span");
unitSpan.className = "j-measure-unit";
unitSpan.textContent = h.unit;
editBtn.appendChild(unitSpan);
}
var editSpan = document.createElement("span");
editSpan.className = "j-measure-edit";
editSpan.textContent = "edit";
editBtn.appendChild(editSpan);
editBtn.addEventListener("click", function () {
journal.measureEditId = h.id;
renderJournal();
});
row.appendChild(editBtn);
return row;
}

function renderMoodRow() {
var row = document.createElement("div");
row.className = "j-row";
var emoji = document.createElement("span");
emoji.className = "j-emoji";
emoji.textContent = "😊";
emoji.setAttribute("aria-hidden", "true");
var label = document.createElement("span");
label.className = "j-label";
label.textContent = "Daily mood";
row.appendChild(emoji);
row.appendChild(label);

var picker = document.createElement("div");
picker.className = "j-mood";
picker.setAttribute("role", "group");
picker.setAttribute("aria-label", "Daily mood");
var current = journal.log.mood;
MOOD_EMOJI.forEach(function (symbol, index) {
var btn = document.createElement("button");
btn.type = "button";
btn.className = "j-mood-btn" + (current === index ? " is-active" : "");
btn.textContent = symbol;
btn.setAttribute("aria-label", "Mood " + (index + 1) + " of 5");
btn.setAttribute("aria-pressed", String(current === index));
btn.addEventListener("click", function () {
patchJournal({ mood: current === index ? null : index });
});
picker.appendChild(btn);
});
row.appendChild(picker);
return row;
}

function renderHydrationRow() {
var row = document.createElement("div");
row.className = "j-row";
var emoji = document.createElement("span");
emoji.className = "j-emoji";
emoji.textContent = "💧";
emoji.setAttribute("aria-hidden", "true");
var label = document.createElement("span");
label.className = "j-label";
label.textContent = "Hydration";
row.appendChild(emoji);
row.appendChild(label);

var hyd = Number(journal.log.hydration) || 0;
var stepper = document.createElement("div");
stepper.className = "j-stepper";

var minus = document.createElement("button");
minus.type = "button";
minus.className = "j-step";
minus.textContent = "−";
minus.disabled = hyd <= 0 || journal.busy;
minus.setAttribute("aria-label", "Decrease hydration");
minus.addEventListener("click", function () {
patchJournal({ hydration: Math.max(0, roundJournal(hyd - 1, 1)) });
});

var track = document.createElement("span");
track.className = "j-track";
var text = document.createElement("span");
text.className = "j-track-text";
text.textContent = formatHydration(hyd);
track.appendChild(text);

var plus = document.createElement("button");
plus.type = "button";
plus.className = "j-step plus";
plus.textContent = "+";
plus.disabled = journal.busy;
plus.setAttribute("aria-label", "Increase hydration");
plus.addEventListener("click", function () {
patchJournal({ hydration: Math.min(100, roundJournal(hyd + 1, 1)) });
});

stepper.appendChild(minus);
stepper.appendChild(track);
stepper.appendChild(plus);
row.appendChild(stepper);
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
journalDayCard.appendChild(renderMoodRow());
journalDayCard.appendChild(renderHydrationRow());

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
setError: setJournalError,
habitMetaText: habitMetaText
}
};
})();
