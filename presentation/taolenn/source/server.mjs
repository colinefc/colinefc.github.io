/**
 * Petit serveur local pour fabriquer la vidéo et les mockups.
 *  - GET  : sert les fichiers du portfolio-v2 (pages, images…)
 *  - POST /save?file=… : enregistre l'image envoyée par la page (une frame, un mockup)
 *    UNIQUEMENT dans presentation/taolenn/ (frames/ ou exports/).
 * Lancement : depuis portfolio-v2, `node presentation/taolenn/source/server.mjs` (port 8766).
 * Concepts : module http de Node, flux (stream) de la requête vers un fichier.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ICI = path.dirname(fileURLToPath(import.meta.url));        // …/presentation/taolenn/source
const RACINE = path.resolve(ICI, "../../..");                     // portfolio-v2
const SORTIE = path.resolve(ICI, "..");                           // presentation/taolenn
const PORT = 8766;

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
  ".webp": "image/webp", ".mp4": "video/mp4", ".webm": "video/webm", ".json": "application/json",
};

http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (req.method === "POST" && url.pathname === "/save") {
    const cible = path.resolve(SORTIE, url.searchParams.get("file") || "");
    const autorise = [path.join(SORTIE, "frames"), path.join(SORTIE, "exports")];
    if (!autorise.some((d) => cible.startsWith(d + path.sep))) {
      res.writeHead(403).end("Dossier interdit");
      return;
    }
    fs.mkdirSync(path.dirname(cible), { recursive: true });
    const flux = fs.createWriteStream(cible);
    req.pipe(flux);
    flux.on("finish", () => res.writeHead(200).end("ok"));
    flux.on("error", (e) => res.writeHead(500).end(String(e)));
    return;
  }

  const fichier = path.resolve(RACINE, "." + decodeURIComponent(url.pathname));
  if (!fichier.startsWith(RACINE)) return res.writeHead(403).end();
  fs.readFile(fichier, (err, data) => {
    if (err) return res.writeHead(404).end("404");
    res.writeHead(200, { "Content-Type": TYPES[path.extname(fichier)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(data);
  });
}).listen(PORT, () => console.log(`Taolenn : http://localhost:${PORT}/presentation/taolenn/source/video.html`));
