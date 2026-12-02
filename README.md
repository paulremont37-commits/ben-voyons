# Ben Voyons !

ARG en réalité augmentée (simulée) dans les rues de Blois, pour la Fondation du Doute.
Projet SAE 501 — IUT de Blois, BUT MMI3 — P&H Industries (Paulo & Hugo).

Web app installable (PWA) en HTML/CSS/JS vanilla, sans build. Hébergée sur GitHub Pages.

- `index.html` · `css/app.css` · `js/app.js` · `js/data.js`
- `manifest.json` + `service-worker.js` : installation sur l'écran d'accueil, hors-ligne
- Polices auto-hébergées : Bricolage Grotesque, Caveat

## Installer sur iPhone
Safari → Partager → **Sur l'écran d'accueil**.

## Tester en local
`python3 -m http.server` puis ouvrir http://localhost:8000 (la caméra exige HTTPS ou localhost).
