const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(__dirname, file), "utf8");
function dataUrl(file) {
  const type = { webp:"image/webp", jpg:"image/jpeg", svg:"image/svg+xml", woff2:"font/woff2", js:"text/javascript", wasm:"application/wasm" }[path.extname(file).slice(1)];
  if (!type) throw Error("Unsupported portable asset " + file);
  return "data:" + type + ";base64," + fs.readFileSync(path.join(__dirname, file)).toString("base64");
}
// One copy of each sheet serves the CSS backgrounds and the optional canvas gallery.
const sheets = Object.create(null);
for (const {sheet} of require("./card-art.js").choices) {
  sheets[sheet] ??= dataUrl("assets/" + sheet + ".webp");
}
const css = file => read(file).replace(/url\("(assets\/[^"]+)"\)/g, (_, src) => {
  const name = path.basename(src, ".webp");
  if (sheets[name]) return "var(--portable-" + name + ")";
  return 'url("' + dataUrl(src) + '")';
});
function inlineScript(file) {
  let js = read(file);
  if (file === "book-covers.js") js = js.replace(/assets\/covers\/\d+\.jpg/g, dataUrl);
  return "<script>\n" + js.replace(/<\/script/gi, "<\\/script") + "\n</script>";
}
const html = read("index.html")
  .replace(/data-engine-src="([^"?]+)\?[^"]+"/, (_,file) => 'data-engine-src="' + dataUrl(file) + '"')
  .replace(/<link rel="manifest".*\/>/, "")
  .replaceAll("icons/bookwords-icon.svg", dataUrl("icons/bookwords-icon.svg"))
  .replace(/<link rel="stylesheet" href="([^"?]+)\?[^"]+" \/>/g, (_, file) => "<style>\n" + css(file) + "\n</style>")
  .replace(/<script src="([^"?]+)\?[^"]+"><\/script>/g, (_,file) => inlineScript(file))
  .replace("</head>", () => '<script>\nwindow.bookWordsSheets = ' + JSON.stringify(sheets) + ';\n' +
    'for (const [name, src] of Object.entries(window.bookWordsSheets)) {\n' +
    '  document.documentElement.style.setProperty("--portable-" + name, "url(" + src + ")");\n' +
    '}\n</script>\n</head>')
  .replace("</body>", () => "<!--\n" + ["vendor/three.LICENSE.txt","vendor/supabase.LICENSE.txt","vendor/flite.LICENSE.txt","assets/Onest-OFL.txt"].map(read).join("\n") + "\n-->\n</body>")
  .replace("</head>", () => '<script>window.bookWordsWorker="' + dataUrl("speech-worker.js") +
    '";window.bookWordsVoice="' + dataUrl("vendor/flite.wasm") + '";</script>\n</head>');
if (/<script src=|<link rel="stylesheet"|url\("assets\//i.test(html)) throw Error("Incomplete portable build");
const folder = path.join(__dirname, "portable");
fs.mkdirSync(folder, {recursive:true});
fs.writeFileSync(path.join(folder, "BookWords.html"),html);
console.log("Built portable/BookWords.html");
