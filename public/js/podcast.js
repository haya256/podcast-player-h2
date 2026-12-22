import { fetchShow, parseShowSlug } from "./feed.js";
import { formatTime } from "./format.js";
import { Library } from "./library.js";

const SAVE_INTERVAL_MS = 5000;
// 初めて開いた人がすぐ試せるように、最初から入れておく番組
const SAMPLE_SHOWS = [{ slug: "haya2_", title: "haya2_" }];

/** LISTEN の番組登録とエピソード一覧。選んだ回を deck で再生し、再生位置を保存する */
export function setupPodcast(root, deck, onPlayError) {
  const $ = (name) => root.querySelector(`[data-ref="${name}"]`);
  const library = new Library(localStorage, SAMPLE_SHOWS);
  const buttons = new Map(); // エピソードの id → 一覧のボタン
  let currentSlug = null;
  let request = 0;

  const showStatus = (text) => {
    $("status").textContent = text;
    $("status").hidden = !text;
  };

  // 番組
  const renderShows = () => {
    const shows = library.shows;
    $("show").replaceChildren(...shows.map(({ slug, title }) => new Option(title, slug)));
    $("show").value = currentSlug ?? "";
    $("shows").hidden = shows.length === 0;
  };

  /** 成功したら true。待っている間に別の番組が選ばれたら、結果を捨てる */
  const openShow = async (slug) => {
    const id = ++request;
    showStatus("エピソードを読み込んでいます…");
    try {
      const show = await fetchShow(slug);
      if (id !== request) return false;
      currentSlug = slug;
      library.selectShow(slug, show.title || slug);
      renderShows();
      renderEpisodes(show.episodes);
      showStatus(show.episodes.length === 0 ? "この番組には再生できるエピソードがありません。" : "");
      return true;
    } catch (error) {
      if (id !== request) return false;
      console.warn(error);
      renderShows(); // 選択を、いま一覧に出ている番組へ戻す
      showStatus("番組を読み込めませんでした。URL と通信状態を確かめてください。");
      return false;
    }
  };

  $("add").addEventListener("submit", async (event) => {
    event.preventDefault();
    const slug = parseShowSlug($("url").value);
    if (!slug) {
      showStatus("LISTEN の番組の URL を入れてください（例: https://listen.style/p/番組名）。");
      return;
    }
    if (await openShow(slug)) $("url").value = "";
  });
  $("show").addEventListener("change", () => openShow($("show").value));
  $("refresh").addEventListener("click", () => openShow($("show").value || library.shows[0].slug));
  $("remove").addEventListener("click", () => {
    library.removeShow($("show").value || library.shows[0].slug);
    request++; // 読み込み中の結果を捨てる
    currentSlug = null;
    renderEpisodes([]);
    showStatus("");
    renderShows();
    if (library.shows.length > 0) openShow(library.shows[0].slug);
  });

  // エピソード
  const renderEpisode = (id) => {
    const entry = buttons.get(id);
    if (!entry) return;
    const { button, meta, episode } = entry;
    const progress = library.getProgress(id);
    const parts = [
      episode.date?.toLocaleDateString("ja-JP"),
      episode.duration ? formatTime(episode.duration) : null,
      progress?.done ? "再生済み" : progress?.time >= 1 ? `${formatTime(progress.time)} から再開` : null,
    ];
    meta.textContent = parts.filter(Boolean).join("・");
    if (deck.id === id) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  };

  function renderEpisodes(episodes) {
    buttons.clear();
    $("episodes").replaceChildren(...episodes.map((episode) => {
      const button = document.createElement("button");
      const title = document.createElement("span");
      const meta = document.createElement("small");
      button.type = "button";
      title.textContent = episode.title;
      button.append(title, meta);
      button.addEventListener("click", () => playEpisode(episode));
      buttons.set(episode.id, { button, meta, episode });
      const item = document.createElement("li");
      item.append(button);
      return item;
    }));
    $("episodes").hidden = episodes.length === 0;
    $("episodes").scrollTop = 0;
    for (const id of buttons.keys()) renderEpisode(id);
  }

  function playEpisode({ id, title, url }) {
    if (deck.id !== id || !deck.loaded) {
      save(); // 同じ回を読み直すときも、直前の位置から始める
      const progress = library.getProgress(id);
      deck.loadUrl({ id, title, url, startAt: progress?.done ? 0 : progress?.time ?? 0 });
    }
    deck.play().catch(onPlayError);
  }

  // 再生位置
  let savedAt = 0;
  function save() {
    // 長さが分かる前は、まだ再生が始まっていない
    if (!deck.id || !deck.loaded || !Number.isFinite(deck.duration)) return;
    savedAt = Date.now();
    library.setProgress(deck.id, deck.ended ? 0 : deck.currentTime, deck.ended);
    renderEpisode(deck.id);
  }
  let shownId = null;
  deck.addEventListener("change", () => {
    if (!deck.playing || Date.now() - savedAt >= SAVE_INTERVAL_MS) save();
    if (deck.id !== shownId) {
      const previous = shownId;
      shownId = deck.id;
      renderEpisode(previous);
      renderEpisode(shownId);
    }
  });
  deck.addEventListener("unload", save);
  window.addEventListener("pagehide", save);

  renderShows();
  if (library.shows.length > 0) openShow(library.shows[0].slug);
}
