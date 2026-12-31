# 點陣圖工具和原始素材

解壓到 walk-rpg 儲存庫最上層。需要 Node.js 和瀏覽器，不必安裝其他套件。

1. `node tools/strip-glb.mjs`
2. `node tools/bake-server.mjs`
3. 開 http://localhost:5174/tools/bake2.html ，等到顯示「完成」（會覆蓋 `sprites/`，手修過的圖先備份）。這頁是怪物；四個職業開 http://localhost:5174/tools/bake-hero.html
4. `node tools/pack-sprites.mjs`
5. 檢查：http://localhost:5174/tools/sheet.html?who=hero&anims=idle,atk1

預覽遊戲：`node server.mjs`，開 http://localhost:5173

## 來源和授權

- `assets-src/Knight.glb`：KayKit Character Pack: Adventurers 1.0，Kay Lousberg，CC0（`licenses/LICENSE-KayKit-Adventurers.txt`）
- `assets-src/Skeleton_*.glb`：KayKit Character Pack: Skeletons 1.0，Kay Lousberg，CC0（`licenses/LICENSE-KayKit-Skeletons.txt`）
- `vendor/addons/`：Three.js 0.188.0，MIT（`vendor/LICENSE`）
- `tools/`、`server.mjs`：本專案自己寫的