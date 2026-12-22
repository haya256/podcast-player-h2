import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { createServer } from "../scripts/serve.js";

let dir, server, base;
before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "serve-test-"));
  await mkdir(path.join(dir, "public/bgm"), { recursive: true });
  await writeFile(path.join(dir, "secret.txt"), "secret");
  await writeFile(path.join(dir, "public/index.html"), "hello");
  await writeFile(path.join(dir, "public/bgm/曲 10#a.mp3"), "0123456789");
  await writeFile(path.join(dir, "public/bgm/曲 2.mp3"), "x");
  await writeFile(path.join(dir, "public/bgm/memo.txt"), "x");
  server = createServer(path.join(dir, "public"));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  server.closeAllConnections();
  server.close();
  await rm(dir, { recursive: true });
});

const song = `/bgm/${encodeURIComponent("曲 10#a.mp3")}`;
const getRange = (range) => fetch(base + song, { headers: { Range: range } });

test("ページと BGM の一覧を返す", async () => {
  assert.equal(await (await fetch(`${base}/`)).text(), "hello");
  assert.deepEqual(await (await fetch(`${base}/bgm/index.json`)).json(), ["曲 2.mp3", "曲 10#a.mp3"]);
  assert.equal((await fetch(`${base}/none`)).status, 404);
});

test("Range に対応する", async () => {
  const part = await getRange("bytes=2-4");
  assert.equal(part.status, 206);
  assert.equal(part.headers.get("content-range"), "bytes 2-4/10");
  assert.equal(await part.text(), "234");
  assert.equal(await (await getRange("bytes=7-")).text(), "789");
  assert.equal(await (await getRange("bytes=-2")).text(), "89");
  assert.equal((await getRange("bytes=10-")).status, 416);
  const all = await fetch(base + song);
  assert.equal(all.status, 200);
  assert.equal(all.headers.get("content-type"), "audio/mpeg");
});

test("public の外は見せない", async () => {
  // fetch は ../ を取り除いてしまうので、そのまま送る
  for (const target of ["/../secret.txt", "/%2e%2e/secret.txt", "/..%2fsecret.txt"]) {
    const status = await new Promise((resolve, reject) => {
      http.get({ port: server.address().port, host: "127.0.0.1", path: target }, (res) => {
        res.resume();
        resolve(res.statusCode);
      }).on("error", reject);
    });
    assert.equal(status, 404, target);
  }
});
