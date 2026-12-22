/** LISTEN の番組・エピソード・RSS の URL から番組名（slug）を取り出す。違う URL なら null */
export function parseShowSlug(input) {
  let url;
  try {
    const text = input.trim();
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (!["listen.style", "www.listen.style", "rss.listen.style"].includes(url.hostname)) return null;
  return url.pathname.match(/^\/p\/([\w-]+)(?:\/|$)/)?.[1] ?? null;
}

/** RSS の再生時間（"367" や "1:02:03"）を秒にする。読めなければ null */
export function parseDuration(text) {
  if (!/^\d+(:\d+){0,2}$/.test(text ?? "")) return null;
  return text.split(":").reduce((total, part) => total * 60 + Number(part), 0);
}

export function isListenHost(url) {
  const { hostname } = new URL(url);
  return hostname === "listen.style" || hostname.endsWith(".listen.style");
}

function parseFeed(xml) {
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  const channel = doc.querySelector("channel");
  if (!channel) throw new Error("RSS として読めませんでした");
  const text = (parent, tag) => parent.getElementsByTagName(tag)[0]?.textContent.trim() ?? "";

  const episodes = [];
  for (const item of channel.querySelectorAll("item")) {
    const url = item.querySelector("enclosure")?.getAttribute("url") ?? "";
    if (!/^https?:\/\//i.test(url) || !URL.canParse(url)) continue;
    const date = new Date(text(item, "pubDate"));
    episodes.push({
      id: text(item, "guid") || url,
      title: text(item, "title") || "（無題）",
      url,
      date: Number.isNaN(date.getTime()) ? null : date,
      duration: parseDuration(text(item, "itunes:duration")),
    });
  }
  return { title: text(channel, "title"), episodes };
}

export async function fetchShow(slug) {
  const response = await fetch(`https://rss.listen.style/p/${slug}/rss`);
  if (!response.ok) throw new Error(`RSS の取得に失敗しました（${response.status}）`);
  return parseFeed(await response.text());
}
