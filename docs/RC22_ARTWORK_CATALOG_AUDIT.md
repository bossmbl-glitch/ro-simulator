# RC22 — HANS 官方圖片來源目錄查核

查核日期：2026-12-30（台灣）。本次只讀取既有來源資料和少量 HTTP HEAD 標頭，沒有下載圖片、重上傳、登入遊戲、變更 CSP 或網站。

## 來源與現有邊界

- [精確 HANS 粉絲維基目錄](https://github.com/hans-ro-fanwiki/hans-ro-fanwiki.github.io/blob/f404f5de8093f12de939ae952249e837e4527f98/public/data/catalog.json)，commit `f404f5de8093f12de939ae952249e837e4527f98`，SHA256 `182a98fdbc9ab5058fae88834c1965b437a48db7592b71af9da34248a9dd3ed5`。
- JERRY 預設目錄 `public/data/catalog.json`；HANS 先行版來自已驗證 `0.38.0` archive + f404 術語修正。先行版 artwork metadata 與 f404 相同。
- 所有目錄中 `image`／`icon` 欄的 `assetId`、`officialPath` 是官方路徑來源證據；全部 `rights: not-cleared, renderAllowed: false`。來源存在不等於授權。
- `AGENTS.md` 允許以已確認的官方圖片路徑直接參照原站 `https://ro.hans-webgametw.com/assets/`，前提是驗證載入及失敗 fallback，不可把未授權的圖像檔案包進公開 Git／Pages。應保留權利說明與下架機制。
- 但 `docs/PRIVATE_WIKI_CLEANUP.md` 記載先前使用者已批准的私人維基外部連結整理：前台停止引用外部原站圖，Lucide 代替，不可產生原站請求。因此目前 `src/main.tsx` 的 Artwork／StageArtwork 是純本機中性圖示；`vite.config.ts` CSP 的 `img-src 'self' data:` 阻擋遠端圖片，`scripts/private-wiki-smoke.mjs` 也要求沒有原站及上游維基請求，公開建置安全檢查要求既有 CSP。
- 上游 f404 實際仍有安全路徑檢查、`loading=lazy`／`referrerPolicy=no-referrer`、先載 equipment.image、失敗 equipment.icon，再失敗 Lucide 的實作；可參考行為，不能把上游規則無聲覆寫私人維基已批准的規則。

## 目錄完整性，並非每個 HTTP URL 已實測

| 統計 | JERRY 預設 | HANS 先行（f404） |
| --- | ---: | ---: |
| 裝備總數 | 860 | 878 |
| 合有效路徑的裝備 image metadata | 860 | 878 |
| 合有效路徑的裝備 icon metadata | 860 | 878 |
| image 是獨立 _art.png | 802 | 868 |
| image 與 icon 同一檔（只有小圖） | 58 | 10 |
| 卡片總數 | 467 | 482 |
| 合有效路徑的卡片 image metadata | 467 | 482 |
| 路徑缺失／格式不合法／assetId 與實體 ID 不符 | 0 | 0 |
| 圖片欄位引用數（含相同） | 2187 | 2238 |
| 不重複候選 URL 數 | 2129 | 2228 |

先行版 10 件裝備只有同一路徑的小圖（不猜測 _art 版本）：1152 雙手劍、1309 獸人斧、1355 鐵鎚、1405 長矛、1407 步兵長矛、1452 彎刃長矛、1460 德瑞尹長戟、2104 圓盾、2244 紅蝶髮帶、2245 紳士帽。兩件新版盾牌需按原路徑保留 `_v2` 後綴：2193、28907；不得從 ID 自動拼接成舊版圖。

所有候選路徑位於相應 `items/` 或 `cards/` 目錄，PNG 擴展名，沒有其他網域、參數或缺失欄位。即使是合法路徑也尚不能宣稱每個 HTTP 資源現在均可用；本次沒有對 2228 個 URL 大量探測。原稽核曾有 2026-11-20 地圖、第三章 452 個圖檔等 HTTP 標頭樣本，不等於全部 f404 圖檔今日皆可用。

### 小規模 HEAD 標頭抽查

| 官方素材路徑 | 查核 |
| --- | --- |
| [items/1101_art.png](https://ro.hans-webgametw.com/assets/items/1101_art.png) | HTTP 200 image/png |
| [items/18691_art.png](https://ro.hans-webgametw.com/assets/items/18691_art.png) 新地獄Ⅴ | HTTP 200 image/png |
| [items/2193_v2_art.png](https://ro.hans-webgametw.com/assets/items/2193_v2_art.png) 新版盾牌 | 8 秒連線逾時；未知，非 404 |
| [cards/4001.png](https://ro.hans-webgametw.com/assets/cards/4001.png) | HTTP 200 image/png |
| [cards/4693.png](https://ro.hans-webgametw.com/assets/cards/4693.png) 新異● | HTTP 200 image/png |

未下載圖檔主體，未驗證畫面解碼、內容、透明邊距、現有瀏覽器 CSP。HTTP200 不是全站圖片授權或運作證明。

## 建議的安全接入

1. 先接「唯讀候選來源資料」與圖片狀態，按角色/裝備/卡片各自的版本精確引用，不自動拼另一版、其他伺服器或替代 ID。
2. 在使用者確認改變之前的外部請求原則後，才針對指定 HANS origin 制定 CSP、站點主機安全驗證、使用者可關閉圖片和權利人下架流程。不得一律放寬外部 URL、不得偷渡其他來源或下載存圖。
3. 若選擇直接遠端引用，採按需懶載、no-referrer、不上傳角色/庫存資料、單次嘗試及原有 Lucide fallback；失敗不循環重試。小圖和大圖分開，卡片放大仍使用既有可鍵盤關閉模組。
4. 先行版可完整定位 878/482 的候選路徑，但正式是否可載入、實際權限與全站實際顯示均應分開驗收。現行 JERRY 圖片 CSP、正式站、存檔與資料版本本次不變。
