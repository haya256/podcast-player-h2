# 付属 BGM の由来

付属 BGM は、このプロジェクトで作ったオリジナル曲と、CC0 で公開されている録音の2種類です。ここに載っていない曲については、何も示していません。

# オリジナル曲

- のんびり散歩.mp3
- 夜のひとりごと.mp3
- 朝の冒険.mp3

## 利用条件

上の3曲は [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.ja) で公開します（SPDX: `CC0-1.0`、[法的文書](https://creativecommons.org/publicdomain/zero/1.0/legalcode)）。

- 法律上できる範囲で、3曲の著作権と関連する権利をすべて放棄します
- 商用・改変・再配布を含めて自由に使えます。クレジット表記も許可も要りません
- 対象は3曲の mp3 と、その旋律・和音・リズムです。`scripts/make-bgm.js` を含むアプリのコードと、このフォルダに足したほかの曲は含みません

## 作り方

- 2026-12-22 に、このプロジェクトのために新しく作った曲です
- 旋律・和音・リズムは、作者の依頼を受けて AI（Anthropic の Claude Opus 5.6）が書きました。楽譜はすべて `scripts/make-bgm.js` の中にあります
- 音は、同じプログラムが矩形波・三角波・疑似乱数のノイズを計算して作っています
- 録音素材、サンプル音源、MIDI データ、既存の曲、ゲームの音声データは使っていません。プログラムが読み込む外部の音声ファイルもありません
- 依頼は「ファミコンの BGM くらいの簡単な曲」という内容で、特定の曲や作曲者に似せる指定はありません

## 自分で確かめる方法

プログラムを読めば、外部の素材を使っていないことが分かります。mp3 がそのプログラムから作られたことは、作り直してハッシュ値を比べると確かめられます。

```bash
node scripts/make-bgm.js
cd public/bgm && sha256sum -c SHA256SUMS
```

`SHA256SUMS` は ffmpeg 8.0.1-3ubuntu2 で作ったファイルの値です。ffmpeg や mp3 エンコーダーの版が違うと、同じ音でも値が変わることがあります。

## 確かめていないこと

- 上の3曲が、既存の曲と偶然似ていないかは調査していません
- この文書は由来の記録で、法的な保証ではありません

# CC0 の録音: Open Goldberg Variations

| ファイル | 配布元のファイル名 |
|---|---|
| バッハ ゴルトベルク変奏曲 アリア.mp3 | `Kimiko_Ishizaka_-_01_-_Aria.mp3` |
| バッハ ゴルトベルク変奏曲 第13変奏.mp3 | `Kimiko_Ishizaka_-_14_-_Variatio_13_a_2_Clav.mp3` |
| バッハ ゴルトベルク変奏曲 第19変奏.mp3 | `Kimiko_Ishizaka_-_20_-_Variatio_19_a_1_Clav.mp3` |

- 作曲: J.S. バッハ（1750年没。曲の著作権は切れています）
- 演奏: Kimiko Ishizaka（ピアノ）
- 録音のライセンス: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.ja)
- 公式サイト: <https://opengoldbergvariations.org/>（「free of copyright (all uses allowed)」と記載）
- 入手元: <https://archive.org/details/The_Open_Goldberg_Variations-11823>（CC0 1.0 と表示）
- 確認日・入手日: 2026-12-22

ファイル名だけを変え、中身は入手したままです。入手時に、配布元が公開している SHA-1 と一致することを確かめました。CC0 なのでクレジット表記は必須ではありませんが、由来が分かるように載せています。
