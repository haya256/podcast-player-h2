import { Deck, setParam } from "./deck.js";
import { clamp } from "./format.js";

export class Mixer {
  #ctx = new AudioContext();
  #master;
  #lastPlaying = [];

  constructor() {
    // iPhone の消音スイッチで無音になるのを防ぐ（対応ブラウザのみ）
    if (navigator.audioSession) navigator.audioSession.type = "playback";

    this.#master = this.#ctx.createGain();
    // 2系統を足したときの音割れを抑える
    const limiter = this.#ctx.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.25;
    this.#master.connect(limiter).connect(this.#ctx.destination);

    this.decks = {
      a: new Deck(this.#ctx, this.#master),
      b: new Deck(this.#ctx, this.#master),
    };

    // 最後に鳴っていた Deck を覚えておく。全部止まったときは更新しない
    for (const deck of Object.values(this.decks)) {
      deck.addEventListener("change", () => this.#rememberPlaying());
    }

    // 着信や画面ロックで止められた AudioContext を、画面に戻ったときに再開する
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && this.playing && this.#ctx.state !== "running") {
        this.#ctx.resume().catch(() => {});
      }
    });
  }

  get playing() { return Object.values(this.decks).some((deck) => deck.playing); }

  setVolume(volume) { setParam(this.#ctx, this.#master.gain, clamp(volume, 0, 1)); }

  playAll() { return Promise.all(Object.values(this.decks).map((deck) => deck.play())); }

  /** 最後に鳴っていた Deck だけを再開する */
  resume() { return Promise.all(this.#lastPlaying.map((deck) => deck.play())); }

  pauseAll() {
    this.#rememberPlaying(); // イベントは遅れて届くので、止める直前の状態をここで記録する
    for (const deck of Object.values(this.decks)) deck.pause();
  }

  #rememberPlaying() {
    const playing = Object.values(this.decks).filter((deck) => deck.playing);
    if (playing.length > 0) this.#lastPlaying = playing;
  }
}
