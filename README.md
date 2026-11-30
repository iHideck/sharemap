# sharemap

世の中のシェアを、国ごとに、年を追って地図で見るサイトです。スマホの OS・メーカー・OS の版・ブラウザー・検索エンジン・SNS・ネットを使う人の割合などを、国ごとに 2010 年から見られます。

Market shares around the world, country by country, year by year. [English](#english)

https://ihideck.github.io/sharemap/

## できること

- 題目を上の帯で切り替える: スマホの OS・スマホのメーカー・iOS の版・Android の版・スマホとパソコン・スマホのブラウザー・検索エンジン・SNS・パソコンの OS・ネットを使う人
- 世界地図を、項目の割合か「いちばん多いもの」で塗り分ける。年の帯を動かすか ▶ を押すと、移り変わりを見られる
- 版の題目は、地図とランキングに「その版以降」の割合を出す。アプリが対応する最低の OS を国ごとに決められる
- 国にカーソルを当てると、その年の値を出す。国を押すと、その国の推移を積み上げのグラフと表で出す
- 世界と大陸（ネットを使う人は World Bank の地域）ごとの推移を、小さなグラフで並べる
- 「国を比べる」で、項目の値で国を並べ、5 年の差・推移・人口と比べる。地域と人口で絞れる
- スマホの OS・OS の版・ネットを使う人では、「使う人（およそ）」（人口 × ネットを使う人の割合 × 割合）も出す
- 題目・年・塗り方・国は URL に残るので、そのまま共有できる
- 日本語と英語、ライトとダークに対応する

## データ

| データ | 置き場所 | 出典 |
| --- | --- | --- |
| 題目ごとのシェア（国・大陸・世界、年ごと） | `public/data/<題目>.json` | [StatCounter Global Stats](https://gs.statcounter.com/)（CC BY-SA 3.0） |
| ネットを使う人の割合 | `public/data/internet.json` | [World Bank](https://data.worldbank.org/indicator/IT.NET.USER.ZS)（CC BY 4.0） |
| 国の地域と人口 | `public/data/countries.json` | [World Bank](https://data.worldbank.org/indicator/SP.POP.TOTL)（CC BY 4.0）。台湾は内政部の発表（`scripts/fetch-data.mjs`） |
| 国境 | `public/geojson/`（コミットしない） | [iHideck/geojson](https://github.com/iHideck/geojson) の `world/countries`（Natural Earth） |

- StatCounter の値は、ウェブのページが見られた数の割合。端末の台数や人数ではない
- 題目の取り方（URL・まとめる列・分けて出す項目の数）は [scripts/topics.mjs](scripts/topics.mjs)、画面の文言と出典は [src/topics.ts](src/topics.ts) にある。題目を足すときは、両方に 1 件ずつ足す
- 毎月 2 日に、GitHub Actions が取り直してコミットし、公開し直す
- 境界は法的な境界を示しません

## 動かす・確かめる

必要なものは Node.js 22 以上です。

| コマンド | すること |
| --- | --- |
| `make setup` | 依存を入れ、国境を取る |
| `make dev` | 手元でサイトを開く（http://localhost:5173/） |
| `make check` | 型・単体テスト・ビルドを検査する（CI と同じ） |
| `make fetch-data` | StatCounter と World Bank から取り直し、`public/data/` を書き出す（1 時間ほど） |
| `make fetch-boundaries` | 国境を取り直す。iHideck/geojson の版を上げたら `npm run boundaries -- --update` で sha256 を書き直す |

main に push すると、GitHub Actions がビルドして GitHub Pages に公開します。

## ライセンス

- コード: [MIT](LICENSE)
- StatCounter のシェアのデータ（`public/data/` の `internet.json`・`countries.json` 以外）: StatCounter Global Stats をもとにしたもの。CC BY-SA 3.0
- 人口・地域・ネットを使う人: World Bank（CC BY 4.0）
- 境界: Made with Natural Earth（パブリックドメイン）

## English

sharemap shows market shares around the world on a map, by country, every year since 2010: mobile OS, phone vendors, iOS and Android versions, mobile vs desktop, mobile browsers, search engines, social media, desktop OS and internet use.

- Shade the map by an item's share or by the leader. Drag the timeline or press ▶ to play through the years.
- For version topics, the map and ranking show the share on that version or newer — handy for picking a minimum OS version.
- Hover a country for that year's values; tap it for a stacked chart and table over time. Small charts for the world and each continent.
- "Compare countries" ranks countries by any item, with the 5-year change, a trend line and population. Mobile OS, OS versions and internet use also show estimated users.
- Topic, year, shading and country are kept in the URL. Japanese and English, light and dark.
- Data is refreshed monthly by GitHub Actions. StatCounter shares are of web page views, not devices or people.
- Develop with `make setup`, `make dev`, `make check`. Code is MIT; StatCounter data is CC BY-SA 3.0; World Bank data is CC BY 4.0.
