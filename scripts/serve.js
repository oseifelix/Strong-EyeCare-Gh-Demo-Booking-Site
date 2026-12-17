// Minimal zero-dependency static server for local preview.
// Serves the same `public/` directory that Firebase Hosting deploys, including
// the clean `/admin` route from firebase.json.
const http = require("http");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..", "public");
const port = Number(process.env.PORT || 4173);

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
};

function resolvePath(urlPath) {
  let relative = decodeURIComponent(urlPath).replace(/^\/+/, "");
  if (relative === "") relative = "index.html";
  if (relative === "admin") relative = "admin.html";

  let filePath = path.join(root, relative);
  const fromRoot = path.relative(root, filePath);
  if (fromRoot.startsWith("..") || path.isAbsolute(fromRoot)) return null;

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, "index.html");
  } else if (!fs.existsSync(filePath) && !path.extname(filePath)) {
    const htmlPath = `${filePath}.html`;
    if (fs.existsSync(htmlPath)) filePath = htmlPath;
  }

  return filePath;
}

const server = http.createServer((req, res) => {
  let urlPath = "/";
  try {
    urlPath = new URL(req.url, "http://localhost").pathname;
  } catch {
    res.writeHead(400);
    res.end("Bad Request");
    return;
  }

  const filePath = resolvePath(urlPath);
  if (!filePath) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("404 Not Found");
      return;
    }
    res.writeHead(200, {
      "Content-Type":
        types[path.extname(filePath).toLowerCase()] ||
        "application/octet-stream",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(content);
  });
});

server.listen(port, () => {
  console.log(`Strong Eye Care preview running at http://localhost:${port}`);
  console.log(`Owner dashboard: http://localhost:${port}/admin`);
});
