const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(__dirname, file), "utf8");
function dataUrl(file) {
  const type = { webp:"image/webp", jpg:"image/jpeg", svg:"image/svg+xml", woff2:"font/woff2", js:"text/javascript" }[path.extname(file).slice(1)];
  if (!type) throw Error("Unsupported portable asset " + file);
  return "data:" + type + ";base64," + fs.readFileSync(path.join(__dirname, file)).toString("base64");
}
const assets = new Map();
const css = file => read(file).replace(/url\("(assets\/[^"]+)"\)/g, (_, src) => {
  if (!assets.has(src)) assets.set(src, dataUrl(src));
  return 'url("' + assets.get(src) + '")';
});
function inlineScript(file) {
  let js = read(file);
  if (file === "book-covers.js") js = js.replace(/assets\/covers\/\d+\.jpg/g, dataUrl);
  if (file === "ambience.js") js = js.replace(/"assets\/(atlas|scenes)\.webp"/g, (_, name) =>
    'document.querySelector("#portable-' + name + '").src');
  return "<script>\n" + js.replace(/<\/script/gi, "<\\/script") + "\n</script>";
}
const html = read("index.html")
  .replace(/data-engine-src="([^"?]+)\?[^"]+"/, (_,file) => 'data-engine-src="' + dataUrl(file) + '"')
  .replace(/<link rel="manifest".*\/>/, "")
  .replaceAll("icons/bookwords-icon.svg", dataUrl("icons/bookwords-icon.svg"))
  .replace(/<link rel="stylesheet" href="([^"?]+)\?[^"]+" \/>/g, (_, file) => "<style>\n" + css(file) + "\n</style>")
  .replace(/<script src="([^"?]+)\?[^"]+"><\/script>/g, (_,file) => inlineScript(file))
  .replace("<body>", () => '<body>\n' + ["atlas","scenes"].map(name =>
    '<img hidden id="portable-' + name + '" src="' + assets.get("assets/"+name+".webp") + '">').join("\n"))
  .replace("</body>", () => "<!--\n" + ["vendor/three.LICENSE.txt","vendor/supabase.LICENSE.txt","assets/Onest-OFL.txt"].map(read).join("\n") + "\n-->\n</body>");
if (/<script src=|<link rel="stylesheet"|url\("assets\//i.test(html)) throw Error("Incomplete portable build");
const folder = path.join(__dirname, "portable");
fs.mkdirSync(folder, {recursive:true});
fs.writeFileSync(path.join(folder, "BookWords.html"),html);
console.log("Built portable/BookWords.html");
