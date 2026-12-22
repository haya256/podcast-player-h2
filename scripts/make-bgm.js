// ファミコン風のオリジナル BGM を作り、public/bgm/ に mp3 で書き出す（ffmpeg が必要）。
// 録音素材や既存の曲は使わず、下の楽譜から波形を計算する。同名のファイルは上書きする。
import { spawnSync } from "node:child_process";
import path from "node:path";
import { updateBgmIndex } from "./bgm-index.js";

const RATE = 44100;

// 旋律は1小節 = 8分音符8個。「-」は前の音を伸ばす、「.」は休み
const SONGS = [
  {
    title: "のんびり散歩", bpm: 96, drums: "k.h.s.h.", duty: 0.25,
    A: {
      chords: "C Am F G C Am G C",
      melody: `E5 - G5 - E5 - C5 - | A4 - C5 - E5 - - - | F5 - E5 D5 C5 - A4 - | B4 - D5 - G4 - - -
             | E5 - G5 - C6 - G5 - | A5 - G5 E5 C5 - - - | D5 - F5 - E5 - D5 - | C5 - - - . . . .`,
    },
    B: {
      chords: "F G Em Am F G C G",
      melody: `A5 - - G5 F5 - C5 - | B4 - D5 - G5 - - - | G5 - - F#5 E5 - B4 - | C5 - E5 - A5 - - -
             | A5 - G5 - F5 - E5 - | D5 - E5 - F5 - D5 - | E5 - - - G5 - - - | . . . . D5 - B4 -`,
    },
  },
  {
    title: "夜のひとりごと", bpm: 80, drums: "k...h...", duty: 0.5,
    A: {
      chords: "Am F C G Am F Dm E",
      melody: `A4 - - C5 E5 - - - | F5 - E5 - C5 - - - | G4 - - C5 E5 - D5 - | D5 - - - B4 - - -
             | A4 - - C5 E5 - A5 - | G5 - F5 - E5 - C5 - | D5 - F5 - E5 - D5 - | E5 - - - G#4 - B4 -`,
    },
    B: {
      chords: "F G Em Am F G Am E",
      melody: `C5 - - - A4 - C5 - | D5 - - - B4 - D5 - | E5 - - - G5 - E5 - | E5 - C5 - A4 - - -
             | F5 - - - E5 - C5 - | D5 - - - G5 - F5 - | E5 - - - - - - - | . . . . E5 - D5 -`,
    },
  },
  {
    title: "朝の冒険", bpm: 126, drums: "k.hhs.hh", duty: 0.25,
    A: {
      chords: "G C D G Em C D G",
      melody: `D5 . D5 B4 G4 - B4 - | C5 - E5 - G5 - E5 - | F#5 - D5 - A4 - D5 - | B4 - - - . . D5 -
             | G5 . G5 E5 B4 - E5 - | E5 - G5 - E5 - C5 - | D5 - E5 - F#5 - A5 - | G5 - - - . . . .`,
    },
    B: {
      chords: "Em C G D Em C Am D",
      melody: `B5 - G5 - E5 - G5 - | G5 - E5 - C5 - E5 - | D5 - G5 - B5 - G5 - | A5 - - - F#5 - - -
             | G5 - E5 - B4 - E5 - | E5 - - D5 C5 - E5 - | A5 - G5 - E5 - C5 - | D5 - F#5 - A5 - - -`,
    },
  },
];
// 最後の A' は旋律を休ませ、伴奏だけにする
const FORM = [["A", true], ["A", true], ["B", true], ["A", true], ["A", false]];

const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (note) => {
  const [, name, sharp, octave] = /^([A-G])(#?)(\d)$/.exec(note);
  return 12 * (Number(octave) + 1) + STEPS[name] + (sharp ? 1 : 0);
};
const freq = (number) => 440 * 2 ** ((number - 69) / 12);

/** 矩形波の角を少し丸め、耳障りな折り返し雑音を抑える（PolyBLEP） */
function blep(phase, step) {
  if (phase < step) return 2 * (phase / step) - (phase / step) ** 2 - 1;
  if (phase > 1 - step) return ((phase - 1) / step) ** 2 + 2 * ((phase - 1) / step) + 1;
  return 0;
}
const pulse = (duty) => (phase, step) =>
  (phase < duty ? 1 : -1) + blep(phase, step) - blep((phase - duty + 1) % 1, step) - (2 * duty - 1);
// ファミコンの三角波は16段の階段状
const triangle = (phase) => Math.round((1 - 4 * Math.abs(phase - 0.5)) * 7.5) / 7.5;

function render(song) {
  const eighth = Math.round((60 / song.bpm / 2) * RATE);
  const out = new Float32Array(eighth * 8 * 8 * FORM.length);

  // 曲の終わりにはみ出した余韻は先頭に足し、ループのつなぎ目を自然にする
  const tone = (start, length, number, wave, gain, decay) => {
    const step = freq(number) / RATE;
    const release = 0.03 * RATE;
    let phase = 0;
    for (let i = 0; i < length + release; i++) {
      const attack = Math.min(1, i / (0.004 * RATE));
      const tail = i < length ? 1 : 1 - (i - length) / release;
      out[(start + i) % out.length] += wave(phase, step) * gain * attack * tail * Math.exp(-i / (decay * RATE));
      phase = (phase + step) % 1;
    }
  };
  let seed = 1; // ファミコンと同じ方式の疑似乱数なので、毎回同じ音になる
  const noise = (start, seconds, gain, hold) => {
    let value = 0;
    for (let i = 0; i < seconds * 5 * RATE; i++) {
      if (i % hold === 0) {
        seed = (seed >> 1) | (((seed ^ (seed >> 1)) & 1) << 14);
        value = seed & 1 ? 1 : -1;
      }
      out[(start + i) % out.length] += value * gain * Math.exp(-i / (seconds * RATE));
    }
  };
  const kick = (start) => {
    let phase = 0;
    for (let i = 0; i < 0.12 * RATE; i++) {
      phase = (phase + (50 + 110 * Math.exp(-i / (0.02 * RATE))) / RATE) % 1;
      out[(start + i) % out.length] += triangle(phase) * 0.3 * Math.exp(-i / (0.04 * RATE));
    }
  };

  FORM.forEach(([part, withMelody], section) => {
    const offset = section * 64 * eighth;
    song[part].chords.split(" ").forEach((chord, bar) => {
      const at = (n) => offset + (bar * 8 + n) * eighth;
      const root = 48 + STEPS[chord[0]];
      const third = chord.endsWith("m") ? 3 : 4;
      // 低音: 根音と5度。伴奏: 和音をばらして弾く
      const bass = root >= 55 ? root - 12 : root;
      tone(at(0), eighth * 2.8, bass, triangle, 0.26, 2);
      tone(at(4), eighth * 1.8, bass + 7, triangle, 0.22, 2);
      tone(at(6), eighth * 1.8, bass, triangle, 0.22, 2);
      const arpeggio = [0, 7, 12, 12 + third, 12, 7, 12, 7];
      arpeggio.forEach((interval, n) => tone(at(n), eighth * 0.8, root + interval, pulse(0.125), 0.055, 0.25));
      [...song.drums].forEach((drum, n) => {
        if (drum === "k") kick(at(n));
        if (drum === "s") noise(at(n), 0.045, 0.06, 4);
        if (drum === "h") noise(at(n), 0.012, 0.03, 1);
      });
    });
    if (!withMelody) return;
    const notes = song[part].melody.replaceAll("|", " ").trim().split(/\s+/);
    if (notes.length !== 64) throw new Error(`${song.title} ${part}: 旋律が ${notes.length} 個（64 個のはず）`);
    notes.forEach((note, n) => {
      if (note === "-" || note === ".") return;
      let length = 1;
      while (notes[n + length] === "-") length++;
      const start = offset + n * eighth;
      tone(start, eighth * (length - 0.15), midi(note), pulse(song.duty), 0.11, 0.9);
      tone(start + Math.round(eighth * 1.5), eighth * (length - 0.15), midi(note), pulse(song.duty), 0.025, 0.6);
    });
  });
  return out;
}

const publicDir = path.join(import.meta.dirname, "../public");
for (const song of SONGS) {
  const samples = render(song);
  const { status, stderr, error } = spawnSync("ffmpeg", [
    "-v", "error", "-y", "-f", "f32le", "-ar", RATE, "-ac", "1", "-i", "pipe:0",
    "-af", "lowpass=f=7000", "-b:a", "128k", "-metadata", `title=${song.title}`,
    "-metadata", "comment=Original tune synthesized by scripts/make-bgm.js (podcast-player-h2). No samples or existing songs used.",
    path.join(publicDir, "bgm", `${song.title}.mp3`),
  ].map(String), { input: Buffer.from(samples.buffer) });
  if (status !== 0) throw error ?? new Error(String(stderr));
  console.log(`${song.title}: ${Math.round(samples.length / RATE)} 秒`);
}
await updateBgmIndex(publicDir);
