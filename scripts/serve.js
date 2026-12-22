import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { pipeline } from "node:stream";
import { fileURLToPath } from "node:url";
import { updateBgmIndex } from "./bgm-index.js";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".opus": "audio/ogg",
  ".flac": "audio/flac",
};

/** "bytes=0-99" を {start, end} にする。指定なし・未対応の形は null、範囲外は false */
function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header ?? "");
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return start <= end ? { start, end } : false;
}

/**
 * root の中身だけを配る開発用サーバー。
 * iPhone の Safari は、Range に対応したサーバーでないと音声を再生しない。
 */
export function createServer(root) {
  return http.createServer(async (request, response) => {
    const fail = (status) => response.writeHead(status).end();
    if (!["GET", "HEAD"].includes(request.method)) return fail(405);
    try {
      let pathname = decodeURIComponent(request.url.split("?")[0]);
      if (pathname.endsWith("/")) pathname += "index.html";
      const file = path.join(root, pathname);
      if (!file.startsWith(root + path.sep) || pathname.includes("\0")) return fail(404);

      // 曲を足したら、ページの再読み込みだけで一覧に出るようにする
      if (pathname === "/bgm/index.json") await updateBgmIndex(root);

      const info = await stat(file);
      if (!info.isFile()) return fail(404);
      const range = parseRange(request.headers.range, info.size);
      if (range === false) {
        return response.writeHead(416, { "Content-Range": `bytes */${info.size}` }).end();
      }
      const headers = {
        "Content-Type": TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream",
        "Content-Length": range ? range.end - range.start + 1 : info.size,
        "Accept-Ranges": "bytes",
        "Cache-Control": "no-cache",
      };
      if (range) headers["Content-Range"] = `bytes ${range.start}-${range.end}/${info.size}`;
      response.writeHead(range ? 206 : 200, headers);
      if (request.method === "HEAD") return response.end();
      // 再生側が途中で接続を切るのは普通のことなので、エラーは無視する
      pipeline(createReadStream(file, range ?? {}), response, () => {});
    } catch (error) {
      if (error instanceof URIError) return fail(400);
      if (error.code === "ENOENT" || error.code === "ENOTDIR") return fail(404);
      console.error(error);
      if (response.headersSent) response.destroy();
      else fail(500);
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 8000);
  createServer(path.join(import.meta.dirname, "../public")).listen(port, () => {
    console.log(`http://localhost:${port} で起動しました（Ctrl+C で終了）`);
  });
}
