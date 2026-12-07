/**
 * Petit serveur local pour fabriquer la vidéo ABC books (même principe que Taolenn).
 *  - GET  : sert les fichiers du portfolio-v2
 *  - POST /save?file=… : enregistre l'image envoyée par la page, UNIQUEMENT dans presentation/abc-books/frames/ ou exports/
 * Lancement : depuis portfolio-v2, `node presentation/abc-books/source/server.mjs` (port 8767).
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ICI = path.dirname(fileURLToPath(import.meta.url));        // …/presentation/abc-books/source
const RACINE = path.resolve(ICI, "../../..");                     // portfolio-v2
const SORTIE = path.resolve(ICI, "..");                           // presentation/abc-books
const PORT = 8767;

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg",
  ".ttf": "font/ttf", ".webp": "image/webp", ".mp4": "video/mp4", ".webm": "video/webm",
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
}).listen(PORT, () => console.log(`ABC books : http://localhost:${PORT}/presentation/abc-books/source/video.html`));
