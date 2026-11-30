# エージェント向けの作業手順

- 構成とコマンドは `README.md` にある
- push の前に `make check` を通す（CI も PR で同じ検査を流す）
- `public/data/` は手で直さない。`make fetch-data` で書き出す
- 国境のファイル（`public/geojson/`）はコミットしない。`boundaries.json` の版と sha256 で取る
- 画面の文言は `src/labels.ts` に、日本語と英語の両方を書く
- 項目の色（`src/styles.css` の `--slot-*`・`--lead-*`・`--ord-*`）は、並びごと色覚の検査を通したもの。変えるときは並びごと検査し直す
- 題目を足すときは、`scripts/topics.mjs`（取り方）と `src/topics.ts`（文言と出典）の両方に足す
- `git add` は、ファイルやディレクトリを明示する（`git add -A` は使わない）
