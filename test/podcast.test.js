import { test } from "node:test";
import assert from "node:assert/strict";
import { isListenHost, parseDuration, parseShowSlug } from "../public/js/feed.js";
import { Library } from "../public/js/library.js";

test("parseShowSlug", () => {
  assert.equal(parseShowSlug(" https://listen.style/p/my-show "), "my-show");
  assert.equal(parseShowSlug("https://listen.style/p/my-show/episode-1?x=1"), "my-show");
  assert.equal(parseShowSlug("https://rss.listen.style/p/my-show/rss"), "my-show");
  assert.equal(parseShowSlug("listen.style/p/my-show"), "my-show");
  assert.equal(parseShowSlug("https://example.com/p/my-show"), null);
  assert.equal(parseShowSlug("https://listen.style/u/someone"), null);
  assert.equal(parseShowSlug(""), null);
});

test("parseDuration", () => {
  assert.equal(parseDuration("367"), 367);
  assert.equal(parseDuration("2:03"), 123);
  assert.equal(parseDuration("1:02:03"), 3723);
  assert.equal(parseDuration(""), null);
  assert.equal(parseDuration("abc"), null);
});

test("isListenHost", () => {
  assert.equal(isListenHost("https://cdn.listen.style/a.mp3"), true);
  assert.equal(isListenHost("https://evil-listen.style/a.mp3"), false);
});

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
}

test("Library は番組と再生位置を保存し、開き直しても残る", () => {
  const storage = memoryStorage();
  const library = new Library(storage);
  library.selectShow("a", "A");
  library.selectShow("b", "B");
  library.selectShow("a", "A2");
  library.setProgress("ep", 12.5, false);

  const reopened = new Library(storage);
  assert.deepEqual(reopened.shows, [{ slug: "a", title: "A2" }, { slug: "b", title: "B" }]);
  assert.deepEqual(reopened.getProgress("ep"), { time: 12.5, done: false });
  reopened.removeShow("a");
  assert.deepEqual(new Library(storage).shows, [{ slug: "b", title: "B" }]);
});

test("Library は壊れた保存内容でも起動する", () => {
  const library = new Library(memoryStorage({
    "podcast-player-h2:shows": "{broken",
    "podcast-player-h2:progress": "3",
  }));
  assert.deepEqual(library.shows, []);
  assert.equal(library.getProgress("ep"), null);
});

test("Library の初期の番組は、外したら復活しない", () => {
  const storage = memoryStorage();
  const defaults = [{ slug: "sample", title: "Sample" }];
  assert.deepEqual(new Library(storage, defaults).shows, defaults);
  new Library(storage, defaults).removeShow("sample");
  assert.deepEqual(new Library(storage, defaults).shows, []);
});
