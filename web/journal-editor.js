(function () {
var A = window.AkosianJournal;
var journal = A.state;
var api = A.api;

var journalEditHabits = document.getElementById("journalEditHabits");
var journalEditor = document.getElementById("journalEditor");
var journalEditorClose = document.getElementById("journalEditorClose");
var habitLibrary = document.getElementById("habitLibrary");
var habitForm = document.getElementById("habitForm");
var habitLabel = document.getElementById("habitLabel");
var habitCreate = document.getElementById("habitCreate");
var habitErr = document.getElementById("habitErr");

function renderJournalEditor() {
journalEditor.hidden = !journal.editorOpen;
journalEditHabits.setAttribute("aria-expanded", String(journal.editorOpen));
journalEditHabits.textContent = journal.editorOpen ? "Close habits" : "Edit habits";
if (!journal.editorOpen) return;

habitLibrary.textContent = "";
journal.habits.forEach(function (h) {
var row = document.createElement("div");
row.className = "j-lib-row";

var emoji = document.createElement("span");
emoji.className = "j-lib-emoji";
emoji.textContent = h.emoji || "•";
emoji.setAttribute("aria-hidden", "true");

var text = document.createElement("span");
text.className = "j-lib-text";
var name = document.createElement("span");
name.className = "j-lib-name";
name.textContent = h.label;
text.appendChild(name);

var remove = document.createElement("button");
remove.type = "button";
remove.className = "btn small danger";
remove.textContent = "Remove";
remove.setAttribute("aria-label", "Remove " + h.label);
remove.addEventListener("click", function () {
removeHabit(h);
});

row.appendChild(emoji);
row.appendChild(text);
row.appendChild(remove);
habitLibrary.appendChild(row);
});
}

function removeHabit(h) {
if (journal.busy) return;
journal.busy = true;
api.setError("");
var suffix = "&habits=1&id=" + encodeURIComponent(h.id) + (h.custom ? "&delete=1" : "");
api.request("DELETE", suffix)
.then(function (res) {
if (res.auth) return;
if (!res.ok) {
journal.busy = false;
api.setError("Could not remove that habit. Try again.");
return;
}
journal.busy = false;
return A.selectDay(journal.date);
})
.catch(function () {
journal.busy = false;
api.setError("Could not remove that habit. Try again.");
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

habitForm.addEventListener("submit", function (event) {
event.preventDefault();
habitErr.textContent = "";
var label = habitLabel.value.trim();
if (!label) {
habitErr.textContent = "Type a habit name.";
habitLabel.focus();
return;
}
habitCreate.disabled = true;
api.request("POST", "&habits=1", {
action: "create",
label: label,
category: "daytime",
type: "binary"
})
.then(function (res) {
habitCreate.disabled = false;
if (res.auth) return;
if (!res.ok) {
habitErr.textContent =
res.body && res.body.error === "too_many_custom"
? "You can have up to 25 of your own habits."
: "Could not add that habit. Try again.";
return;
}
habitLabel.value = "";
return A.selectDay(journal.date);
})
.catch(function () {
habitCreate.disabled = false;
habitErr.textContent = "Could not add that habit. Try again.";
});
});

A.setEditor(renderJournalEditor);
})();
