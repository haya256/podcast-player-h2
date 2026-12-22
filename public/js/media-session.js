import { clamp } from "./format.js";

/**
 * ロック画面やイヤホンのボタンを、2つの Deck にまとめて効かせる。
 * 何もしないと、ブラウザが選んだ片方の Deck だけが操作される。
 * 曲名・再生位置・早送りは Deck A（未読み込みなら B）を対象にする。
 */
export function setupMediaSession(mixer, onError) {
  const session = navigator.mediaSession;
  if (!session) return;
  const { a, b } = mixer.decks;
  const main = () => (a.loaded ? a : b);

  const handlers = {
    play: () => mixer.resume().catch(onError),
    pause: () => mixer.pauseAll(),
    seekbackward: () => main().skip(-15),
    seekforward: () => main().skip(30),
    seekto: ({ seekTime }) => main().seek(seekTime),
  };
  for (const [action, handler] of Object.entries(handlers)) {
    try {
      session.setActionHandler(action, handler);
    } catch {
      // このブラウザが対応していない操作は飛ばす
    }
  }

  let title = null;
  const update = () => {
    const deck = main();
    if (!deck.loaded) return;
    if (deck.title !== title) {
      title = deck.title;
      session.metadata = new MediaMetadata({ title, artist: "Podcast BGM Mixer for LISTEN" });
    }
    session.playbackState = mixer.playing ? "playing" : "paused";
    if (Number.isFinite(deck.duration) && deck.duration > 0) {
      session.setPositionState?.({
        duration: deck.duration,
        playbackRate: deck.rate,
        position: clamp(deck.currentTime, 0, deck.duration),
      });
    }
  };
  for (const deck of [a, b]) deck.addEventListener("change", update);
}
