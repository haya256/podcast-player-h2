import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AUDIO = /\.(mp3|m4a|aac|wav|ogg|opus|flac)$/i;

/** public/bgm/ の音声ファイルを調べ、曲の一覧 index.json を作る。変化がなければ書かない */
export async function updateBgmIndex(publicDir) {
  const dir = path.join(publicDir, "bgm");
  const files = (await readdir(dir).catch(() => null))?.filter((name) => AUDIO.test(name) && !name.startsWith("."));
  if (!files) return [];
  files.sort(new Intl.Collator("ja", { numeric: true }).compare);

  const target = path.join(dir, "index.json");
  const json = `${JSON.stringify(files, null, 2)}\n`;
  if (await readFile(target, "utf8").catch(() => null) !== json) await writeFile(target, json);
  return files;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = await updateBgmIndex(path.join(import.meta.dirname, "../public"));
  console.log(`BGM の一覧を更新しました（${files.length} 曲）`);
}
