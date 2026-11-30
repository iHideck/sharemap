# sharemap

世の中のシェアを、国ごとに、年を追って地図で見るサイトです。スマホの OS（iOS・Android など）の国別のシェアを、StatCounter の値で見られます。

Market shares around the world, country by country, year by year. [English](#english)

https://ihideck.github.io/sharemap/

## できること

- 世界地図を、iOS の割合・Android の割合・いちばん多い OS で塗り分ける。年の帯を動かすか ▶ を押すと、2010 年からの移り変わりを見られる
- 国にカーソルを当てると、その年の OS ごとの値を出す。国を押すと、その国の推移を積み上げのグラフと表で出す
- 世界と大陸ごとの推移を、小さなグラフで並べる
- 「出す国を選ぶ」で、iOS か Android の割合で国を並べ、5 年の差・推移・人口と比べる。地域と人口で絞れる
- 年・塗り方・国は URL に残るので、そのまま共有できる
- 日本語と英語、ライトとダークに対応する

## データ

| データ | 置き場所 | 出典 |
| --- | --- | --- |
| スマホの OS のシェア（国・大陸・世界、年ごと） | `public/data/mobile-os.json` | [StatCounter Global Stats](https://gs.statcounter.com/os-market-share/mobile/worldwide)（CC BY-SA 3.0） |
| 国の地域と人口 | `public/data/countries.json` | [World Bank](https://data.worldbank.org/indicator/SP.POP.TOTL)（CC BY 4.0）。台湾は内政部の発表（`scripts/fetch-data.mjs`） |
| 国境 | `public/geojson/`（コミットしない） | [iHideck/geojson](https://github.com/iHideck/geojson) の `world/countries`（Natural Earth） |

- シェアは、スマホから見られたウェブのページの数の割合。端末の台数ではない
- 分けて出す OS は、どこかの大陸で 3% を超えたものから 7 つまで。残りは「そのほか」にまとめる（[scripts/topics.mjs](scripts/topics.mjs)）
- 毎月 2 日に、GitHub Actions が取り直してコミットし、公開し直す
- 題目（ブラウザー・検索エンジンなど）を足すときは、[scripts/topics.mjs](scripts/topics.mjs) に 1 件足す
- 境界は法的な境界を示しません

## 動かす・確かめる

必要なものは Node.js 22 以上です。

| コマンド | すること |
| --- | --- |
| `make setup` | 依存を入れ、国境を取る |
| `make dev` | 手元でサイトを開く（http://localhost:5173/） |
| `make check` | 型・単体テスト・ビルドを検査する（CI と同じ） |
| `make fetch-data` | StatCounter と World Bank から取り直し、`public/data/` を書き出す（20 分ほど） |
| `make fetch-boundaries` | 国境を取り直す。iHideck/geojson の版を上げたら `npm run boundaries -- --update` で sha256 を書き直す |

main に push すると、GitHub Actions がビルドして GitHub Pages に公開します。

## ライセンス

- コード: [MIT](LICENSE)
- シェアのデータ（`public/data/mobile-os.json`）: StatCounter Global Stats をもとにしたもの。CC BY-SA 3.0
- 人口と地域: World Bank（CC BY 4.0）
- 境界: Made with Natural Earth（パブリックドメイン）

## English

sharemap shows market shares around the world on a map. The first topic is mobile operating systems (iOS, Android, Symbian, BlackBerry…) by country since 2010, from StatCounter Global Stats.

- Shade the map by iOS share, Android share or the leading OS. Drag the timeline or press ▶ to play through the years.
- Hover a country for that year's shares; tap it for a stacked chart and table over time.
- Small charts for the world and each continent.
- "Pick where to launch" ranks countries by iOS or Android share, with the 5-year change, a trend line and population. Filter by region and population.
- Year, shading and country are kept in the URL for sharing. Japanese and English, light and dark.
- Data is refreshed monthly by GitHub Actions. Shares are of mobile web page views, not devices.
- Develop with `make setup`, `make dev`, `make check`. Code is MIT; share data is CC BY-SA 3.0 (StatCounter); population is CC BY 4.0 (World Bank).
