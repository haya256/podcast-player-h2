import { setupBgm } from "./bgm.js";
import { isListenHost } from "./feed.js";
import { formatDb, formatPercent, formatRate, formatTime } from "./format.js";
import { setupMediaSession } from "./media-session.js";
import { Mixer } from "./mixer.js";
import { setupPodcast } from "./podcast.js";

const STORAGE_KEY = "podcast-player-h2:settings";
const DEFAULTS = {
  master: { volume: 1 },
  a: { volume: 1, rate: 1, low: 0, mid: 0, high: 0, pitch: true, loop: false },
  b: { volume: 0.4, rate: 1, low: 0, mid: 0, high: 0, pitch: true, loop: true },
};

function loadSettings() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
  } catch {
    // 読めない・壊れているときは初期値で始める
  }
  const settings = structuredClone(DEFAULTS);
  for (const [group, values] of Object.entries(settings)) {
    for (const key of Object.keys(values)) {
      const value = saved[group]?.[key];
      if (typeof value === typeof values[key]) values[key] = value;
    }
  }
  return settings;
}

const settings = loadSettings();

function saveSettings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // 保存できなくても再生には影響しない
  }
}

/** スライダーと設定値・表示・適用先をつなぐ。値を外から入れる関数を返す */
function bindSlider(root, key, values, format, apply) {
  const input = root.querySelector(`[data-control="${key}"]`);
  const output = root.querySelector(`[data-output="${key}"]`);
  const update = () => {
    values[key] = input.valueAsNumber;
    output.textContent = format(values[key]);
    input.setAttribute("aria-valuetext", output.textContent);
    apply(values[key]);
  };
  const set = (value) => {
    input.value = value;
    update();
  };
  input.addEventListener("input", () => {
    update();
    saveSettings();
  });
  set(values[key]);
  return set;
}

function bindCheckbox(root, key, values, apply) {
  const input = root.querySelector(`[data-control="${key}"]`);
  input.checked = values[key];
  apply(values[key]);
  input.addEventListener("change", () => {
    values[key] = input.checked;
    apply(values[key]);
    saveSettings();
  });
}

function setupDeck(id, title, deck) {
  const root = document.getElementById("deck-template").content.firstElementChild.cloneNode(true);
  const $ = (name) => root.querySelector(`[data-ref="${name}"]`);
  const values = settings[id];
  root.dataset.deck = id;
  root.setAttribute("aria-label", title);
  $("title").textContent = title;
  document.getElementById("decks").append(root);

  // 読み込み
  const showMessage = (text) => {
    $("message").textContent = text;
    $("message").hidden = !text;
  };
  $("file").addEventListener("change", (event) => {
    const [file] = event.target.files;
    if (file) deck.loadFile(file);
    event.target.value = ""; // 同じファイルを選び直せるようにする
  });
  root.addEventListener("dragover", () => root.classList.add("dragover"));
  root.addEventListener("dragleave", (event) => {
    if (!root.contains(event.relatedTarget)) root.classList.remove("dragover");
  });
  root.addEventListener("drop", (event) => {
    root.classList.remove("dragover");
    const [file] = event.dataTransfer.files;
    if (file) deck.loadFile(file);
  });

  // 再生
  const seek = $("seek");
  let dragging = false;
  $("play").addEventListener("click", () => {
    if (deck.playing) deck.pause();
    else play(deck.play());
  });
  $("back").addEventListener("click", () => deck.skip(-15));
  $("forward").addEventListener("click", () => deck.skip(30));
  seek.addEventListener("input", () => {
    dragging = true;
    $("current").textContent = formatTime(seek.valueAsNumber);
  });
  seek.addEventListener("change", () => {
    dragging = false;
    deck.seek(seek.valueAsNumber);
  });

  const render = () => {
    if (deck.loaded) {
      showMessage("");
      $("filename").textContent = deck.title;
    }
    const seekable = deck.loaded && Number.isFinite(deck.duration);
    $("play").textContent = deck.playing ? "一時停止" : "再生";
    $("play").disabled = !deck.loaded;
    for (const control of [$("back"), $("forward"), seek]) control.disabled = !seekable;
    $("duration").textContent = formatTime(deck.duration);
    if (!dragging) {
      seek.max = seekable ? deck.duration : 0;
      seek.value = deck.currentTime;
      $("current").textContent = formatTime(deck.currentTime);
    }
    seek.setAttribute("aria-valuetext", $("current").textContent);
    renderMaster();
  };
  deck.addEventListener("change", render);
  deck.addEventListener("error", () => {
    render();
    showMessage(loadErrorMessage(deck));
  });

  // 調整
  bindSlider(root, "volume", values, formatPercent, (v) => deck.setVolume(v));
  const setRate = bindSlider(root, "rate", values, formatRate, (v) => deck.setRate(v));
  const setEq = ["low", "mid", "high"].map((band) =>
    bindSlider(root, band, values, formatDb, (v) => deck.setEq(band, v)));
  $("rate-reset").addEventListener("click", () => {
    setRate(1);
    saveSettings();
  });
  $("eq-reset").addEventListener("click", () => {
    for (const set of setEq) set(0);
    saveSettings();
  });
  bindCheckbox(root, "pitch", values, (on) => deck.setPreservesPitch(on));
  bindCheckbox(root, "loop", values, (on) => deck.setLoop(on));
  render();
}

function loadErrorMessage(deck) {
  if (!deck.id) return "このファイルは再生できませんでした。別の音声ファイルを選んでください。";
  if (isListenHost(deck.url)) {
    return "エピソードを読み込めませんでした。通信状態を確かめて、もう一度選んでください。";
  }
  return `この回の音声は LISTEN の外（${new URL(deck.url).hostname}）にあり、再生できませんでした。`
    + "音声ファイルをダウンロードすれば、「ファイルを選ぶ」から聴けます。";
}

function reportPlayError(error) {
  // AbortError は再生開始前に停止・差し替えしただけ。読み込み失敗は error イベントで表示する
  if (error.name !== "AbortError" && error.name !== "NotSupportedError") console.error(error);
}

function play(promise) {
  promise.catch(reportPlayError);
}

const mixer = new Mixer();
const { a, b } = mixer.decks;
const masterRoot = document.getElementById("master");
const playAll = document.getElementById("play-all");

function renderMaster() {
  playAll.textContent = mixer.playing ? "両方止める" : "両方再生";
  playAll.disabled = !a.loaded && !b.loaded;
}

setupDeck("a", "Deck A: Podcast", a);
setupDeck("b", "Deck B: BGM", b);
bindSlider(masterRoot, "volume", settings.master, formatPercent, (v) => mixer.setVolume(v));
playAll.addEventListener("click", () => {
  if (mixer.playing) mixer.pauseAll();
  else play(mixer.playAll());
});

const podcastRoot = document.getElementById("podcast");
document.querySelector('[data-deck="a"] [data-ref="message"]').after(podcastRoot);
setupPodcast(podcastRoot, a, reportPlayError);
const bgmRoot = document.getElementById("bgm");
document.querySelector('[data-deck="b"] [data-ref="message"]').after(bgmRoot);
setupBgm(bgmRoot, b, reportPlayError);
setupMediaSession(mixer, reportPlayError);

// Deck の外に落としたファイルをブラウザが開いて、画面が消えるのを防ぐ
for (const type of ["dragover", "drop"]) {
  document.addEventListener(type, (event) => event.preventDefault());
}
