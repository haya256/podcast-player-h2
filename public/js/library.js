const SHOWS_KEY = "podcast-player-h2:shows";
const PROGRESS_KEY = "podcast-player-h2:progress";

/** 登録した番組と、エピソードごとの再生位置をブラウザに保存する */
export class Library {
  #storage;
  #shows;
  #progress;

  /** defaultShows は、番組をまだ一度も保存していないときに使う。外したあとは復活しない */
  constructor(storage, defaultShows = []) {
    this.#storage = storage;
    const shows = this.#read(SHOWS_KEY);
    this.#shows = Array.isArray(shows) ? shows.filter((show) => show?.slug) : defaultShows;
    const progress = this.#read(PROGRESS_KEY);
    this.#progress = new Map(progress && typeof progress === "object" ? Object.entries(progress) : []);
  }

  /** 最後に選んだ番組が先頭に来る */
  get shows() { return [...this.#shows]; }

  selectShow(slug, title) {
    this.#shows = [{ slug, title }, ...this.#shows.filter((show) => show.slug !== slug)];
    this.#write(SHOWS_KEY, this.#shows);
  }

  removeShow(slug) {
    this.#shows = this.#shows.filter((show) => show.slug !== slug);
    this.#write(SHOWS_KEY, this.#shows);
  }

  /** @returns {{time: number, done: boolean} | null} */
  getProgress(id) { return this.#progress.get(id) ?? null; }

  setProgress(id, time, done) {
    this.#progress.set(id, { time, done });
    this.#write(PROGRESS_KEY, Object.fromEntries(this.#progress));
  }

  #read(key) {
    try {
      return JSON.parse(this.#storage.getItem(key));
    } catch {
      return null;
    }
  }

  #write(key, value) {
    try {
      this.#storage.setItem(key, JSON.stringify(value));
    } catch {
      // 保存できなくても再生には影響しない
    }
  }
}
