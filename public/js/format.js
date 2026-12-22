export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** 秒を 1:02:03 / 2:03 の形にする。長さが不明なら --:-- */
export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "--:--";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export function formatDb(db) {
  return `${db > 0 ? "+" : ""}${db} dB`;
}

export function formatPercent(ratio) {
  return `${Math.round(ratio * 100)}%`;
}

export function formatRate(rate) {
  return `${rate.toFixed(2)}×`;
}
