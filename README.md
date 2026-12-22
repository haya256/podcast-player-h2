# Podcast BGM Mixer for LISTEN（ベータ版）

Podcast と BGM を同時に再生し、音量・速度・イコライザーを別々に調整できる Web アプリです。
Podcast は [LISTEN](https://listen.style/) の番組か手元の音声ファイル、BGM は `public/bgm/` に置いた曲か手元の音声ファイルを使います。

LISTEN とは関係のない個人が作った、非公式のアプリです。

ベータ版です。予告なく機能が変わったり、保存した番組や再生位置が消えたりすることがあります。

**すぐ使う:** <https://haya256.github.io/podcast-player-h2/>

## 動作環境

- iPhone・iPad: iOS / iPadOS 17.5 以降
- パソコン・Android: Chrome・Edge 123 以降、Safari 17.5 以降、Firefox 120 以降

使っている機能から割り出した目安です。実際に確認したのは、iPhone 16e と、パソコンの Chromium 系ブラウザです。

## 手元で動かす

```bash
npm start
```

ブラウザで <http://localhost:8000> を開き、Deck A に Podcast、Deck B に BGM を読み込みます。

- **LISTEN の番組:** Deck A に番組の URL（`https://listen.style/p/番組名`）を追加し、一覧からエピソードを選びます。最初からサンプルの番組が1つ入っていて、「外す」で消せます。続きから再生できるよう、再生位置を保存します
- **用意した BGM:** `public/bgm/` に音声ファイルを置いてページを再読み込みすると、Deck B に一覧が出ます
- **音声ファイル:** 「ファイルを選ぶ」から選びます。PC ではドラッグ＆ドロップでも読み込めます。

- 手元の音声ファイルはブラウザの中だけで扱い、どこにも送信しません
- 音声が LISTEN の外（anchor.fm など）にある番組は、一覧は出ても再生できないことがあります
- 音量などの設定、追加した番組、再生位置はブラウザごとに保存します。音声ファイルは保存しないので、開くたびに選んでください
- 「音の高さを保つ」を外すと、速度に合わせて音の高さも変わります

`npm start` は、同じネットワークの端末からも `public/` の中身が見える状態で起動します。

## 必要なもの

- Node.js 22 以上（`npm start` の配信とテスト用）

依存パッケージもビルドもありません。

## 公開するとき

`main` に push すると、GitHub Actions がテストをしてから `public/` を GitHub Pages に公開します。静的なファイルだけなので、ほかの配信サービスにもそのまま置けます。

- BGM の一覧は `public/bgm/index.json` です。`npm start` で開いたときに自動で更新します。手動で更新するときは `npm run bgm` を実行します
- `public/bgm/` に置いた曲は、公開すると誰でもダウンロードできます。再配布してよい曲だけを置いてください
- はじめから入っている曲については、下の「付属 BGM の権利」を見てください

## 付属 BGM の権利

付属の曲は、どれも CC0 1.0 です。

**CC0 の録音:** バッハ「ゴルトベルク変奏曲」の3曲は、Kimiko Ishizaka のピアノによる [Open Goldberg Variations](https://opengoldbergvariations.org/) の録音です。

**オリジナル曲:** 「のんびり散歩」「夜のひとりごと」「朝の冒険」は、このプロジェクトのために AI（Claude）で作ったオリジナル曲です。録音素材や既存の曲は使わず、`scripts/make-bgm.js` に書いた楽譜から音を計算しています。

この3曲は [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.ja) で公開します。商用・改変・再配布を含めて自由に使え、クレジット表記も要りません。対象は曲だけで、アプリのコードは含みません。

同じプログラムで mp3 を作り直して照合できます（ffmpeg が必要）。詳しい由来と確かめ方は [public/bgm/README.md](public/bgm/README.md) にあります。

## 開発

```bash
npm test
```

| ファイル | 役割 |
|---|---|
| `public/js/deck.js` | 再生1系統分の音の処理 |
| `public/js/mixer.js` | 2つの Deck と全体の音量 |
| `public/js/feed.js` | LISTEN の RSS の取得と読み取り |
| `public/js/library.js` | 番組と再生位置の保存 |
| `public/js/podcast.js` | 番組の追加とエピソード一覧の画面 |
| `public/js/bgm.js` | 用意した BGM の一覧 |
| `public/js/media-session.js` | ロック画面・イヤホンのボタンへの対応 |
| `public/js/ui.js` | 画面と音の処理の接続、設定の保存 |
| `public/js/format.js` | 時刻などの表示 |
| `scripts/serve.js` | 開発用サーバー |
| `scripts/make-bgm.js` | 付属 BGM の作成 |
| `scripts/bgm-index.js` | BGM の一覧の作成 |

## ライセンス

アプリのコードは [MIT License](LICENSE)、付属の BGM は CC0 1.0 です。
