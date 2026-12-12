# BookWords

BookWords is a personal English vocabulary app for words collected from books.

It works as a static Progressive Web App with these features.

- folders for books
- an illustrated daily plan with ungraded word practice
- an optional Three.js gallery in Cards with an offline Canvas fallback
- editable word cards with local illustrations
- tests for translation, spelling, and listening
- daily progress and streak stars
- export and import backups

## Build and test

Run the local tests and rebuild the self-contained HTML from the repository root.

```powershell
node --test *.test.cjs
node build-portable.cjs
Compress-Archive -LiteralPath portable/BookWords.html -DestinationPath BookWords-portable.zip -Force
```

The checked-in browser bundles use Three.js 0.187.0 and Supabase JS 2.119.0. The Three.js IIFE exposes the rendering, scene, geometry, material, texture, raycasting and vector classes used by `ambience.js`. See `vendor/` and `assets/` for licences. Online translation, cover lookup and device sync require a connection. Speech uses the device's available voices.

## Run Locally

Open the project folder and start the local server:

```powershell
node server.cjs
```

Then open:

```text
http://127.0.0.1:5176/
```

## Publish

The app can be published with GitHub Pages from the repository root.

## BIM Academy (separate repository)

BIM Academy is a separate, independent application for learning BIM/ТИМ, Revit,
Navisworks, AutoCAD, and Civil 3D.

- Repository: [big-arch/bim-learning-app](https://github.com/big-arch/bim-learning-app)
- Published: https://big-arch.github.io/bim-learning-app/
- Documentation: See [bim-learning-app README](https://github.com/big-arch/bim-learning-app/blob/main/README.md)
