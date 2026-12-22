/** public/bgm/ に用意した曲の一覧。1曲も無ければ何も表示しない */
export async function setupBgm(root, deck, onPlayError) {
  let files;
  try {
    const response = await fetch("bgm/index.json", { cache: "no-cache" });
    if (!response.ok) return;
    files = await response.json();
  } catch (error) {
    console.warn(error);
    return;
  }
  if (!Array.isArray(files) || files.length === 0) return;

  const buttons = files.map((file) => {
    const url = new URL(`bgm/${encodeURIComponent(file)}`, document.baseURI).href;
    const title = file.replace(/\.[^.]+$/, "");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = title;
    button.addEventListener("click", () => {
      if (deck.url !== url || !deck.loaded) deck.loadUrl({ id: null, title, url, startAt: 0 });
      deck.play().catch(onPlayError);
    });
    return { url, button };
  });
  root.querySelector('[data-ref="songs"]').replaceChildren(...buttons.map(({ button }) => {
    const item = document.createElement("li");
    item.append(button);
    return item;
  }));
  root.hidden = false;

  deck.addEventListener("change", () => {
    for (const { url, button } of buttons) {
      if (deck.url === url) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    }
  });
}
