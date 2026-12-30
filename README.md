# 行走 RPG 雛型

拿著手機走路才會出現怪物的 2.5D 網頁遊戲。

- 想改數值、主角圖、怪物、GPS 設定：`js/config.js`
- 真實地圖：`js/osm.js`（抓資料）、`js/street.js`（畫成街道）。虛構街區：`js/map-data.js`
- 地圖資料來自 OpenStreetMap 貢獻者（ODbL），由 OpenFreeMap / OpenMapTiles 提供。使用真實地圖時，畫面上的來源標示不可移除。
- 定位只留在手機記憶體，不存檔。抓地圖時，OpenFreeMap 會知道你在哪一格地圖（約 2 公里寬）。
- 使用 Three.js（MIT，見 `vendor/LICENSE`）。角色動作參考 KayKit 素材（CC0，見 `licenses/`）。

接手開發請先看 [HANDOFF.md](HANDOFF.md)。
