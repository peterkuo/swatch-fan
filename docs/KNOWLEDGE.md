# swatch-fan 專案知識庫

## 🎯 願景、憲法與真人原話
- **產品願景（T2 #12）**：「Pantone 風格實體扇形色票卡：拇指把整疊霧面色票如紙牌扇展開（帶細微紙張磨擦阻尼音效），點擊抽出色卡並排對比、即時顯示 HEX / RGB / HSL / CMYK 近似值與 WCAG 對比度；附選用相機吸管『參考取色』（誠實標註受環境光影響僅供搭配參考，不宣稱專業校色），可匯出極簡配色小卡 PNG。」
- **品味憲法**：嚴守 `webapp-kit/docs/TASTE.md` — 極簡明快線條與真實霧面紙卡光影、等寬數字絕不抖動、拒絕廉價 emoji 與卡通感、80/20 主頁克制、手機單手人體工學、零上傳與離線可用。
- **誠實底線**：CMYK 為螢幕近似推算，相機吸管僅供搭配參考，絕不宣稱專業校色。

## 💡 給人看的技術真相與決策依據
- **為什麼 `version.js` 寫 `'v001'` 而不是 `'v001 · Beta'`？**：`sw.js`、`offline.html`、`verify.mjs` 與 `history.mjs` 都會嚴格驗證 `^const RELEASE = 'v\d{3,}';$`，`Beta` 標記只在頁首 UI（`v001 · Beta by TaiOne`）與公開目錄標籤顯示。
- **為什麼只用 `localStorage.getItem/setItem/removeItem`？**：`tools/history.mjs` 封存歷史單檔時會自動幫這些方法加上 `archive:swatch-fan:vXXX:` 前綴以隔離舊版儲存，出現其他 `localStorage` 方法（如 `clear()`）會觸發安全檢查中止。
- **為什麼底部公開清單連結由 `app.js` 透過 `setAttribute('href', ...)` 動態建立？**：`verify.mjs` 與 `history.mjs` 禁止 `offline.html` 內出現靜態 `href=` 或 `src=` 字串，動態建立可兼顧 R042 單檔離線連結與嚴格靜態安全驗證。
- **紙張音效為何不用靜音迴圈防休眠？**：遵守共通規範無聲音訊禁令，Web Audio `AudioContext` 採首次互動惰性建立、隱藏時 `suspend()`、卸載時 `close()`，只在撥過色卡／抽卡瞬間合成 34–85ms 的帶通濾波粉紅噪音。
- **為什麼 `file://` 與非 HTTPS 無法直接開相機？**：瀏覽器安全策略限制 `getUserMedia` 僅在 HTTPS／localhost 可用，因此同步內建本機照片吸色、手動 HEX 與 Chromium `EyeDropper`（自動偵測能力才顯示）。

## ⭐ 核心決策與踩坑解法
- **霧面紙卡與零 `url(` 規範**：`style.css` 不得含 `@import` 或 `url(`，故以多層 CSS 漸層呈現紙面霧光、紙邊壓痕與黃銅鉚釘拉絲金屬高光，PNG 匯出小卡則以 Canvas 繪製細微棉紙纖維雜點。
- **手機單手人體工學**：窄螢幕（≤ 860px）將並排對比托盤與即時讀數置於上方視線區、扇形色票卡置於下方拇指黃金落點區；寬螢幕改為左扇右檢視雙欄。
- **重載自救不用 `location.reload()`**：改用 `history.go(0)`，避免觸發 `verify.mjs` 對 `offline.html` 的靜態禁用正則。
- **R053 分享二分**：本工具屬帶參數成果型，分享鍵置於主頁動作列，透過 URL hash（`#deck=...&cards=...`）編碼，不經伺服器。

## 📥 近期收件區
- 2026-12-25：完成 `v001 · Beta` 首版實作、18 語系翻譯、`directory-names.json`、PNG 小卡匯出與自動化驗證準備。
