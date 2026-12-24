(function () {
function load(src, next) {
var s = document.createElement("script");
s.src = src;
s.onload = next;
s.onerror = next;
document.head.appendChild(s);
}
load("/journal.js", function () {
load("/journal-editor.js", function () {
load("/overview.js", function () {
load("/app-core.js");
});
});
});
})();
