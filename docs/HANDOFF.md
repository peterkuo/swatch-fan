# 專案交接（swatch-fan）

## 目標與使用情境
- 產品名稱：**扇形色票卡（Swatch Fan）**，版本 `v001 · Beta`。
- 賣點草稿（供公開清單參考）：Pantone 風格實體扇形色票卡，拇指撥開帶細微紙張磨擦阻尼音效，可抽出並排檢視 WCAG 對比度與匯出極簡配色小卡 PNG。
- 主要裝置：行動裝置優先（單手拇指橫掃展開、比較托盤在上方視線區），桌面瀏覽器採左扇右比較雙欄並排，支援滑鼠與鍵盤快捷鍵。

## 使用者已確認的偏好、專案例外及原因
- 本輪由使用者一次性完整授權自主拍板規格、實作、驗收、`git & gh` 建倉發布、公開目錄投遞箱入列與收尾。
- 標記為 `v001 · Beta`（`version.js` 維持 `const RELEASE = 'v001';` 以通過 `sw.js`／`offline.html`／`history.mjs` 驗證，頁首顯示 `v001 · Beta by TaiOne`）。
- R053 分享歸類：**成果／帶參數設定型 App**，故「分享」按鈕置於主頁動作列，以網址片段 `#deck=...&cards=...` 分享配色組合（無私人資料）。
- 參考取色誠實底線：選用相機吸管、本機照片吸色、螢幕吸管（支援時）與手動 HEX，明確標註「受螢幕、鏡頭與環境光影響，僅供搭配參考，不宣稱專業校色」，全程零上傳。

## 檔案分工、資料保存、版本與快取機制
- `index.html`、`style.css`：主畫面結構與霧面紙卡／黃銅鉚釘光影樣式（零 `url(` 與 `@import`，無外部 CDN）。
- `color.js`：HEX/RGB/HSL/CMYK 近似轉換、WCAG 2.1 相對亮度與對比度、CIE Lab ΔE76 最近色票匹配。
- `palettes.js`：4 疊原創精選霧面色票（紙墨四季／莫蘭迪霧／大地礦物／鮮明對比，共 80 色）。
- `app.js`：扇形拖曳與阻尼手感、Web Audio 紙張磨擦音效（惰性建立、`visibilitychange` 暫停、`pagehide` 關閉）、並排托盤（最多 4 張＋Undo）、參考取色抽屜（含 `track.stop()`）、1200×1500 PNG 匯出、R042 底部連結與全域錯誤逃生出口。
- `locales.js`：完整 18 語系翻譯與首選語言回退。
- `site.js`、`download.js`、`versions.js`、`sw.js`、`version.js`、`manifest.webmanifest`、`offline.html`：對齊 `webapp-kit` 範本。
- `localStorage` 僅保存 `swatch-fan.language`、`swatch-fan.sound`、`swatch-fan.state`（`schemaVersion: 1`，只使用 `getItem`/`setItem`/`removeItem` 並全包 `try/catch`）。

## 單檔離線版產生與驗收、授權和素材來源
- `node tools/icons.mjs` 產生 180/192/512 PNG 扇形色票圖示；`node tools/offline.mjs` 產生 `offline.html`。
- 全專案零外部套件、零 CDN、零外部圖示或字型；授權為 MIT License（TaiOne）。

## 本次更新的通用偏好與範本同步狀態
- 2026-12-25：新建專案直接採最新 `webapp-kit` 範本與 `docs/TASTE.md`（v1），已建置 `.webapp-kit` 基準與 `docs/WEBAPP-RULES.md`。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態
- 發布後透過 `node tools/publish-app.mjs swatch-fan --publish --queue` 排入投遞箱（避免搶 `webApps` 鎖），並刷新 Local 測試清單。實際狀態見本輪收尾回報。

## 本機預覽、測試、建置及發布指令
```sh
node tools/icons.mjs
node tools/offline.mjs
node --test tools/verify.mjs
node tools/preview.mjs
node ../webapp-kit/tools/stability-lint.mjs swatch-fan
node ../webapp-kit/tools/stability-smoke.mjs swatch-fan
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 儲存庫：`https://github.com/peterkuo/swatch-fan`（公開，`main` 根目錄）
- 正式網址：`https://peterkuo.github.io/swatch-fan/`

## 統計、搜尋驗證及索引狀態
- GoatCounter 端點：`https://taione.goatcounter.com/count`，固定路徑 `/swatch-fan/`（僅正式站連線時送出，排除參數與離線檔）。

## 已測項目與結果、實機待測項目
- `node --test tools/verify.mjs`：20/20 PASS（含 18 語系、`offline.html` 隔離與授權、SW 快取一致性、GoatCounter 範圍隔離、色差/WCAG/80 張色票完整性）。
- `node ../webapp-kit/tools/stability-lint.mjs swatch-fan --strict`：PASS（0 error, 0 warn）。
- `node ../webapp-kit/tools/stability-smoke.mjs swatch-fan`：PASS（5/5 gates）。
- 無頭 Edge CDP E2E 驗證：桌面 `1280×800` 與手機 `390×844`（`fanStage` 完整落在首屏 y=593–830px）、`de`/`ar`（RTL）無水平溢位、`file://` 直開 `offline.html` 正常、切換色系／收合展開／清空復原／手動 HEX 取色並計算最近色票／1200×1500 PNG 匯出（~614 KB data URL）／URL hash 還原，全程 0 `console.error`、0 `pageerror`。
- 實機待測：iPhone / iPad Safari 真機頂端安全區清晰度、相機即時吸管在不同環境光下的準確度與手感、主畫面版手動更新、紙張摩擦音在行動裝置喇叭與靜音鍵的表現。

## 已知限制與下一步
- CMYK 數值為 sRGB 公式近似推算，非印刷廠 ICC 分色；相機取色受白平衡與環境光影響，僅供視覺搭配參考。
- 下一步：依真機回饋微調扇形弧度、紙張摩擦音色與色票命名；轉正時評估是否補齊 18 語系獨立色名並移除 `Beta` 標記。
