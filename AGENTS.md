# swatch-fan 專案規則

此為獨立的 GitHub Pages 純靜態 Web App（`v001 · Beta`）。先讀 `../webapp-kit/AGENTS.md`、`../webapp-kit/docs/TASTE.md` 及其共用章節。無法存取時讀 [完整規則快照](docs/WEBAPP-RULES.md)。使用繁體中文（台灣）溝通。

- 每次施工先檢查共用規範更新，並按順序讀本專案 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（第一、二層必讀且不擅改真人原話與憲法）、`docs/RIGHTS.md` 與 Git 工作區。
- 動手寫入前先以 `node ../webapp-kit/tools/lock.mjs acquire swatch-fan ...` 取得專案鎖；同步公開目錄一律走投遞箱（`node ../webapp-kit/tools/publish-app.mjs swatch-fan --publish --queue`）。
- 嚴守 `TASTE.md`：極簡明快線條與真實霧面紙卡光影、等寬數字絕不抖動、零廉價 emoji 圖示、80/20 主頁克制、手機單手拇指人體工學。
- `version.js` 嚴格保持純版號格式 `const RELEASE = 'v001';`，`Beta` 標記僅呈現在頁首 UI（`v001 · Beta by TaiOne`）與公開目錄標籤。
- `localStorage` 只使用 `getItem` / `setItem` / `removeItem`（包 `try/catch`），以相容 `history.mjs` 的封存隔離檢查。
- `app.js` 動態建立 `moreAppsSlot` 與下載連結，避免在 `offline.html` 中觸發 `href=` / `src=` / `location.reload` 靜態安全限制。
- 相機吸管永遠為選用且誠實標註「受螢幕、鏡頭與環境光影響，僅供搭配參考，不宣稱專業校色」，全程裝置本機處理、零上傳。
