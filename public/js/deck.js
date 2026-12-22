import { clamp } from "./format.js";

const EQ_BANDS = {
  low: { type: "lowshelf", frequency: 200 },
  mid: { type: "peaking", frequency: 1000, Q: 0.7 },
  high: { type: "highshelf", frequency: 4000 },
};

/** プチノイズが出ないよう、なめらかに値を変える。停止中は時計が進まないので直接入れる */
export function setParam(ctx, param, value) {
  param.cancelScheduledValues(ctx.currentTime);
  if (ctx.state === "running") {
    param.setTargetAtTime(value, ctx.currentTime, 0.015);
  } else {
    param.value = value;
  }
}

/**
 * 再生1系統分。DOM の操作部品には触らない。
 * 状態が変わると "change"、別の音声に替える直前に "unload"、読み込みに失敗すると "error" イベントを出す。
 */
export class Deck extends EventTarget {
  #ctx;
  #audio = new Audio();
  #eq = {};
  #fader;
  #objectUrl = null;
  #startAt = 0;
  /** エピソードの id。ローカルファイルなら null */
  id = null;
  title = "";
  url = "";

  constructor(ctx, destination) {
    super();
    this.#ctx = ctx;
    this.#audio.preload = "metadata";
    // 別サイトの音声は、これが無いと Web Audio に通したとき無音になる
    this.#audio.crossOrigin = "anonymous";
    this.#audio.addEventListener("loadedmetadata", () => {
      if (this.#startAt > 0) this.#audio.currentTime = this.#startAt;
      this.#startAt = 0;
    });

    let node = ctx.createMediaElementSource(this.#audio);
    for (const [band, { type, frequency, Q }] of Object.entries(EQ_BANDS)) {
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = frequency;
      if (Q) filter.Q.value = Q;
      this.#eq[band] = filter;
      node = node.connect(filter);
    }
    // iOS では audio.volume が効かないため、音量は GainNode で変える
    this.#fader = ctx.createGain();
    node.connect(this.#fader).connect(destination);

    for (const type of ["play", "pause", "ended", "timeupdate", "durationchange", "seeked", "emptied"]) {
      this.#audio.addEventListener(type, () => this.dispatchEvent(new Event("change")));
    }
    this.#audio.addEventListener("error", () => this.dispatchEvent(new Event("error")));
  }

  get loaded() { return this.#audio.src !== "" && !this.#audio.error; }
  get playing() { return !this.#audio.paused; }
  get ended() { return this.#audio.ended; }
  get currentTime() { return this.#startAt || this.#audio.currentTime; }
  get duration() { return this.#audio.duration; }
  get rate() { return this.#audio.playbackRate; }

  loadFile(file) {
    this.#load({ id: null, title: file.name.replace(/\.[^.]+$/, ""), url: URL.createObjectURL(file), startAt: 0 });
    this.#objectUrl = this.url;
  }

  /** @param {{id: string, title: string, url: string, startAt: number}} source */
  loadUrl(source) { this.#load(source); }

  #load({ id, title, url, startAt }) {
    // 再生位置を保存できるよう、入れ替える前に知らせる
    this.dispatchEvent(new Event("unload"));
    this.#audio.pause();
    if (this.#objectUrl) URL.revokeObjectURL(this.#objectUrl);
    this.#objectUrl = null;
    Object.assign(this, { id, title, url });
    this.#startAt = startAt;
    this.#audio.src = url;
    this.#audio.load(); // iOS は load() を呼ばないと長さを読みにいかない
    this.dispatchEvent(new Event("change"));
  }

  /** iOS の制限があるため、ユーザー操作のイベント内から同期的に呼ぶこと */
  play() {
    if (!this.loaded) return Promise.resolve();
    if (this.#ctx.state !== "running") this.#ctx.resume().catch(() => {});
    return this.#audio.play();
  }

  pause() { this.#audio.pause(); }

  seek(seconds) {
    if (!Number.isFinite(this.duration)) return;
    this.#audio.currentTime = clamp(seconds, 0, this.duration);
  }

  skip(seconds) { this.seek(this.currentTime + seconds); }

  setVolume(volume) { setParam(this.#ctx, this.#fader.gain, clamp(volume, 0, 1.5)); }

  setRate(rate) {
    const value = clamp(rate, 0.5, 2);
    // src を替えると playbackRate は defaultPlaybackRate に戻るので、両方に入れる
    this.#audio.defaultPlaybackRate = value;
    this.#audio.playbackRate = value;
  }

  setPreservesPitch(on) { this.#audio.preservesPitch = on; }

  setLoop(on) { this.#audio.loop = on; }

  /** @param {"low"|"mid"|"high"} band */
  setEq(band, db) { setParam(this.#ctx, this.#eq[band].gain, clamp(db, -12, 12)); }
}
