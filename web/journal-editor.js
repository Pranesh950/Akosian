(function () {
var A = window.AkosianJournal;
var journal = A.state;
var api = A.api;

var journalEditHabits = document.getElementById("journalEditHabits");
var journalEditor = document.getElementById("journalEditor");
var journalEditorClose = document.getElementById("journalEditorClose");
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

function renderJournalEditor() {
journalEditor.hidden = !journal.editorOpen;
journalEditHabits.setAttribute("aria-expanded", String(journal.editorOpen));
journalEditHabits.textContent = journal.editorOpen ? "Close habits" : "Edit habits";
if (!journal.editorOpen) return;

if (!habitEmoji.options.length) {
var symbols = journal.emojis.length ? journal.emojis : ["⭐"];
symbols.forEach(function (symbol) {
var opt = document.createElement("option");
opt.value = symbol;
opt.textContent = symbol;
habitEmoji.appendChild(opt);
});
}

var active = {};
journal.habits.forEach(function (h) {
active[h.id] = true;
});
var q = String(journal.search || "").trim().toLowerCase();
habitLibrary.textContent = "";
var shown = 0;
(journal.library || []).forEach(function (h) {
if (q && h.label.toLowerCase().indexOf(q) === -1 && h.id.toLowerCase().indexOf(q) === -1) {
return;
}
shown += 1;
var row = document.createElement("div");
row.className = "j-lib-row" + (active[h.id] ? " is-active" : "");

var emoji = document.createElement("span");
emoji.className = "j-lib-emoji";
emoji.textContent = h.emoji || "•";
emoji.setAttribute("aria-hidden", "true");

var textWrap = document.createElement("span");
textWrap.className = "j-lib-text";
var name = document.createElement("span");
name.className = "j-lib-name";
name.textContent = h.label;
var meta = document.createElement("span");
meta.className = "j-lib-meta";
meta.textContent =
(h.category === "nighttime" ? "Nighttime" : "Daytime") +
" · " +
api.habitMetaText(h) +
(h.custom ? " · Custom" : "");
textWrap.appendChild(name);
textWrap.appendChild(meta);

var toggle = document.createElement("button");
toggle.type = "button";
toggle.className = "btn small" + (active[h.id] ? "" : " primary");
toggle.textContent = active[h.id] ? "Remove" : "Add";
toggle.addEventListener("click", function () {
toggleHabit(h.id, Boolean(active[h.id]));
});

row.appendChild(emoji);
row.appendChild(textWrap);
row.appendChild(toggle);

if (h.custom) {
var del = document.createElement("button");
del.type = "button";
del.className = "btn small danger";
del.textContent = "Delete";
del.addEventListener("click", function () {
deleteCustomHabit(h.id);
});
row.appendChild(del);
}
habitLibrary.appendChild(row);
});

if (!shown) {
var none = document.createElement("div");
none.className = "j-lib-row";
none.textContent = "No habits match that search.";
habitLibrary.appendChild(none);
}
}

function toggleHabit(id, isActive) {
if (journal.busy) return;
journal.busy = true;
api.setError("");
var req = isActive
? api.request("DELETE", "&habits=1&id=" + encodeURIComponent(id))
: api.request("POST", "&habits=1", { action: "add", id: id });
req
.then(function (res) {
if (res.auth) return;
if (!res.ok) {
journal.busy = false;
api.setError("Could not update your habits. Try again.");
return;
}
journal.busy = false;
return A.selectDay(journal.date);
})
.catch(function () {
journal.busy = false;
api.setError("Could not update your habits. Try again.");
});
}

function deleteCustomHabit(id) {
if (journal.busy) return;
journal.busy = true;
api.setError("");
api.request("DELETE", "&habits=1&delete=1&id=" + encodeURIComponent(id))
.then(function (res) {
if (res.auth) return;
if (!res.ok) {
journal.busy = false;
api.setError("Could not delete that habit. Try again.");
return;
}
journal.busy = false;
return A.selectDay(journal.date);
})
.catch(function () {
journal.busy = false;
api.setError("Could not delete that habit. Try again.");
});
}

journalEditHabits.addEventListener("click", function () {
journal.editorOpen = !journal.editorOpen;
api.setError("");
renderJournalEditor();
});

journalEditorClose.addEventListener("click", function () {
journal.editorOpen = false;
renderJournalEditor();
});

habitSearch.addEventListener("input", function () {
journal.search = habitSearch.value;
renderJournalEditor();
});

habitType.addEventListener("change", function () {
habitTargetWrap.hidden = habitType.value !== "counter";
habitUnitWrap.hidden = habitType.value !== "measure";
});

habitForm.addEventListener("submit", function (event) {
event.preventDefault();
habitErr.textContent = "";
var label = habitLabel.value.trim();
if (!label) {
habitErr.textContent = "Give your habit a name.";
habitLabel.focus();
return;
}
var payload = {
action: "create",
label: label,
emoji: habitEmoji.value,
type: habitType.value,
category: habitCategory.value
};
if (habitType.value === "counter") {
var target = Number(habitTarget.value);
if (!isFinite(target) || target < 1 || target > 99) {
habitErr.textContent = "Enter a whole-number target from 1 to 99.";
habitTarget.focus();
return;
}
payload.target = Math.round(target);
}
if (habitType.value === "measure") payload.unit = habitUnit.value.trim();
habitCreate.disabled = true;
api.request("POST", "&habits=1", payload)
.then(function (res) {
habitCreate.disabled = false;
if (res.auth) return;
if (!res.ok) {
habitErr.textContent =
res.body && res.body.error === "too_many_custom"
? "You can create up to 25 custom habits."
: "Could not create that habit. Try again.";
return;
}
habitLabel.value = "";
habitUnit.value = "";
habitTarget.value = "4";
habitSearch.value = "";
journal.search = "";
return A.selectDay(journal.date);
})
.catch(function () {
habitCreate.disabled = false;
habitErr.textContent = "Could not create that habit. Try again.";
});
});



A.setEditor(renderJournalEditor);
})();
