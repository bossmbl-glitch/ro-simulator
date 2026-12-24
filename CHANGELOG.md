# Changelog

## 2026-12-23

- 同步 HANS V0.29.0～V0.33.2 公告與來源雜湊（mechanicsLatest 升至 0.33.2；用戶端畫面仍標示 0.28.42）。來源清單見 `docs/HANS_V0332_SOURCE.json`。
  - main-BNOcv2PN.hzd8c55239.js  43d29c3a7ff233eebd273e802b67d981cfd8dfa809e072e5d42d6639073de770
  - soul_linker-DllBVIRO.hzf2e49e6f.js  27aa7566704aeff20275b122a2f9d0717e7362f79e9f7bb942c927b4bc036196
  - manifest.json  f22f5aeec6dc2cb6146c06b010b258bf9009137a86509e6f89c211b1ba017762
- 卡片特殊能力 140 張依用戶端 22 階數值表全量比對，更新 14 張：6 張暴擊系核心卡（4147、4430、4485、4487、4993、4997），以及 8 張小王／英雄卡（4352、4392、4640、4651、4675、4677、4679、4682）。監視者 4392、4640 的戰力係數同步更新。
- 無際篇章補上馬來亞區怪物與 5 隻隱藏王的屬性。逐關列出官方剋制建議，並與屬性表交叉核對；隱藏王不列入逐關倍率，另行顯示。
- 屬性鍛造補上 +10、手別倍率、生效範圍、屬性石兌換與轉換器「無屬性」。各級成功率、費用與加成由伺服器設定，未列數值。
- 補充世界王每週輪替、卡片回收員無際卡池、轉移卡片、材料分頁、停用神格切換與 3 倍速。
- V0.28.42 公告只保留官方四條，無際篇章內容改列於 V0.29.0。
- 新增 `scripts/import-hans-v0332.cjs`；先執行 `scripts/import-hans-bd1.cjs` 再執行此檔。
- 驗證方式為 npm run typecheck、npm test、VITE_PUBLIC_MODE=1 npm run build、npm run smoke、node scripts/verify-public-dist.mjs。

## 2026-12-22

- 同步 HANS V0.28.41～V0.28.42 繁中公告與來源雜湊（mechanicsLatest 升至 0.28.42，0.28.40 移入 previous 鏈）。
  - main-BNOcv2PN.hz3fa67be8.js  f3c81a3b31a8193f0798c2e49b846de422976b50be5fb7efd363bd53613b85b6
  - soul_linker-DllBVIRO.hz3e3256ea.js  c0dc5eba05f903df637ee44435261de34d6a1d12e7c16eda3c62584af0a3920d
  - manifest.json  22ac636682196ffc6688231657c82e705f95e65a7032db364df1f71b36187fd0
- 卡片特殊能力表（101 張）依 main 數值表全量比對，34 張有差異者同步 22 階數值：第四、五章卡片副本欄（改造 index 6）與難度／副本＋N 欄（index 12～21），以及英雄卡 4969～4979 的改 0～改 5；卡片戰力表 MX／MV2 同步 34 張卡的副本欄，RF／MC／CHM 不變。MVP 卡片說明依同版 soul_linker 的 RO_CMB 表更新。
- 關卡資料新增 `bossSchedule`（33 關），由 soul_linker 關卡設定（yW）的 bosses 與 intruder 靜態解析，並補齊原缺的 `runLengthSeconds`；關卡展開後依出現時間列出 Boss，同秒出現者各自標示。
- 承傷說明區分團隊副本一般預警王招（上限 95%、無敵可擋；世界樹的詛咒不套用王招倍率；冥界之鐘為致死判定、顯示 999）、光環扣血（每秒比例扣血、無無敵判斷與倍率上限）與世界王預警技（最大 HP 60%、無敵可擋），一般關卡與副本雜兵仍適用承傷公式；團隊副本規則補上承傷與 V0.28.41 傷害顯示說明。
- 傭兵說明補上 V0.28.41 起使用主人部分護甲，比例由伺服器設定（merc.cfg.armorShare）。
- 驗證方式為 npm run typecheck、npm test、VITE_PUBLIC_MODE=1 npm run build、node scripts/verify-public-dist.mjs。

## 2026-12-21

- [關卡分頁恢復經驗計算並精簡介面說明](?page=experience)。
- 裝備詳情恢復精簡版基礎 GS 試算。
- 同步 HANS V0.28.36～V0.28.40 公告、卡片屬性、監視者戰力與特效聯動。
- 新增地獄Ⅴ機制、合成與掉落說明，王血與怪物倍率待副本管理員視窗確認。
- 補充傭兵升級、插卡、外觀、積分賽雕像與稱號、溢出顯示及傷害上限。

## 2026-12-20

- 同步 HANS V0.28.28～V0.28.31 繁中公告與來源雜湊，保留 40 職、246 招技能資料。
- 新增第四、五章 48 張卡片、8 組套裝及 42 件裝備與掉落來源，更新英雄卡能力和卡片戰力。
- 補上 HANS V0.28.32～V0.28.35 公告：監視者卡片砲台數量（每多插 1 張同卡再多一倍），阿修羅機械戰士等七張卡改造成長已由官方恢復，卡片說明改寫不影響數值。
- 新增英雄壓力與大招、傭兵養成、洗鍊礦石、主城與回購說明，更新團隊副本、公會及交易規則與搜尋捷徑。
- 經驗值計算恢復為「遊戲機制 → 更多主題」（#experience），舊 ?page=experience 網址改導向此處；關卡資料與現行第五章圖鑑的名稱及週目 GS 門檻一致，加上對應測試。
- 裝備強化的精煉、升星表逐級列出數值倍率（精煉 +1～+4 每級 +4%、+5～+7 每級 +6%、+8～+10 每級 +12%，+10 為 ×1.70；升星每星 ×1.05，★10 約 ×1.629；兩者相乘），依 2026-12-20 HANS 客戶端精煉表與升星設定。
- 詞條說明依 2026-12-20 客戶端補上穿透擲骰與溢出條件、光環施放範圍、遠程打擊（鎖定打擊，攻擊力看近戰標籤決定吃 STR 或 DEX）、地面範圍與範圍標籤的差異及團隊副本近戰／遠程分類；技能頁加上詞條說明與溢出轉傷害連結。

## 2026-12-18

- 依 HANS 官方客戶端 soul_linker 新增寶箱道具圖鑑，收錄 50 種局內道具的五種品質數值、開箱與疊加規則，支援分類與搜尋。
- 遊戲機制頁重新分組：主要主題分成「戰鬥」「掉落與養成」，新增「裝備強化」「世界王」，其餘收進「更多主題」；移除經驗計算機與裝備 GS 試算。

## 2026-12-17

- 同步 HANS V0.28.25～V0.28.27 繁中公告，更新對戰隱身、公會、傭兵插卡、一般卡片結算與公開頻道規則。
- 依同版 main 與 soul_linker 核對穿透詞條、獵鷹與座狼機制，新增搜尋捷徑。40 職、246 招技能資料沿用原值。

## 2026-12-15

- 同步 HANS V0.28.3～V0.28.24 共 22 版公告，新增傭兵、掛網場、每日王、套裝圖鑑與公會攻略及搜尋捷徑，更新個人副本、遠征勳章與溢出說明。
- 12/15 客戶端靜態比對沿用 40 職、246 招技能與原有裝備、卡片、關卡、怪物及掉落表。來源 SHA-256 如下。
  - main-BNOcv2PN.hz83bbb9be.js  fba94d64719a7c55e218f5571d47cde6b97319c3dab85f01e9bd5d6ff7308cd6
  - soul_linker-DllBVIRO.hz55d94807.js  a302853d92e8f5a4d70bca1819d3b39cd30e6a2ef063b72d911b67bd6415affe
  - manifest.json  4ecddedd6e309b93c90b410b10fe68bca93ebe652479645c65521af3cd5e40c7
- 驗證方式為 npm run typecheck、npm test、VITE_PUBLIC_MODE=1 npm run build、node scripts/verify-public-dist.mjs。

## 2026-12-13 V0.28.1／V0.28.2 打孔器、盾牌卡片倍率、能力點上限與第五章怪物合體

- 盾牌卡片（V0.28.1）：`src/data/hans-shield-onehand.json` 盾牌卡片效果 ×1.5 → ×1.3（詞綴 ×1.5、戰力 ×1.11 與單手武器規則不變）；裝備詳情、卡片詳情、更新說明同步，並註明左手拿武器（雙刀，`RO_SHB.TD`）不適用單手武器補強、換裝搬卡只把副手盾牌卡搬到單手劍／短劍。
- 打孔器（V0.28.2，道具 #7541）：新增 `src/data/hans-v0282.json`；打 1 孔用 1 個打孔器，遠征副本管理員「兌換」分頁 500 枚遠征勳章／個、不限每週次數（一次 1～99 個、直接入帳）；可交易、拍賣、擺攤，不能存公會倉庫。遊戲機制「打孔」改寫並附舊勳章價格對照表，副本規則、交易、圖書館參考頁同步。
- 能力點：單項分配上限 150 → 300（soul `pH`、`RO_SCAP.cap`），戰鬥頁補 AGI 99／150／300 點的冷卻縮短參考（約 40%／50%／67%）。
- 怪物合體：`src/monster-merge.ts` 新增 `chapter5`（120／80 隻）、`mergeThresholdFor()` 依 `RO_MM` `ch4Re`（`^c[45](?:f|h[1-9])?_`）判斷，合體怪單隻血量無條件捨去（`mergedUnitHp()`）；戰鬥頁與遊戲機制頁同步。
- 反傷小王（`RO_CHAPTER4BOSS.thorns`）：新增 `src/thorns-bosses.ts`；「齊爾的機械工廠」（愛麗俄守衛）與「索格拉特沙漠・沙暴」（泥人巨像）及對應英雄模式的關卡說明加註 7:00 出場、每次反彈 50 點真實傷害（無視防禦、可致死）、冷卻 0.2 秒，無盡／故事／PvP 不觸發。
- 技能：八方苦無說明依 V0.28.2 soul 更新；`public/data/skills.json` 來源改為 `soul_linker-DllBVIRO.hz13118159.js`。
- 公告與來源：`docs/HANS_BALANCE_RELEASES.json`、`public/data/balance.json` 新增 V0.28.2、V0.28.1；V0.28.0 移除盾牌戰力 ×1.11 的待核對註記。`docs/HANS_SOURCE_AUDIT.json` 的 `mechanicsLatest`、`skillsSoul` 改為 2026-12-13 快照（`hans-20261213`），V0.28.0 移入 `previous`。裝備、卡片、關卡、怪物與 `UA` 掉落表與 V0.28.0 相同，`catalog.json` 不變。
- 測試：新增 `tests/hans-v0282.test.mjs`，既有測試對齊新的公告順序、盾牌卡片倍率與合體門檻。

## 2026-12-12 V0.28.0 盾牌與單手武器、掉落表與幸運商人

- 盾牌與單手武器：裝備詳情依用戶端 `RO_SHB` 試算——盾牌額外難度詞綴 ×1.5、戰力 ×1.11；單手武器可切換「拿盾牌」（戰力 ×1.11）或「不拿盾牌」（詞綴 ×1.5）；戰力取更新前與更新後較大者。詞綴表與下拉選單顯示加成後的數值。卡片詳情對武器、盾牌卡註記卡片效果 ×1.3／×1.5。
- 打孔：盾牌最多 5 孔（第 5 孔 500 枚遠征勳章）。
- 掉落：依 V0.28.0 用戶端掉落表（`UA`）重建第四章 4 關、第五章 4 關與第五章節慶 2 關共 79 隻怪物的 478 筆裝備掉落；連結總數不變，首領與小怪的裝備對調。匯入腳本 `scripts/import-hans-v0280-drops.cjs`。
- 新增 V0.28.0 更新說明（遊戲公告、機制頁）：幸運商人猜拳與樂透、公會置頂公告與副本招募卡、英雄模式每日保底傳說、副本未造成傷害不能擲骰、財富排行、黑暗模式、聊天頻道開關、交易提示。
- 來源：V0.28.0 用戶端檔靜態解析（`docs/HANS_V0280_SOURCE.json`）。盾牌與拿盾牌單手武器的戰力 ×1.11、實際掉落部位與機率尚未在遊戲內核對，頁面標示待驗證。

## 2026-12-12 移除合成計算頁

- 遊戲機制「卡片合成師」補回手續費核對狀態、節慶卡與資料版本說明；「副本卡合成」補回副本 ＋N 效果倍率表、來源日期與官網連結。
- 卡片頁「篩選」按鈕向輔助技術說明已套用幾項篩選；「同卡只留最高 GS」的名稱與畫面文字一致。
- 卡片列表只在 GS 高→低排序時顯示名次；更新紀錄「看打孔價格」連結回到原段落；舊網址 nh 參數沿用本機的一般卡片設定。
- 匿名使用統計：「切換檢視」只計同一頁內的切換；卡片列表合併後，從其他頁進入卡片頁只算一次頁面瀏覽。
- 合成計算頁的功能已由卡片頁涵蓋：屬性排序與「改⁵＋N 以下」比較數值，卡片詳情的合成表列出各級效果、GS、張數、手續費與總成本，副本卡詳情含難度升階試算；手續費與張數規則見遊戲機制「卡片合成師」。卡片頁的「合成計算」按鈕移除。
- 舊網址 ?page=fusion 改開卡片頁（保留所選屬性），#raid-fusion 改開副本卡列表；全站搜尋與更新紀錄的連結同步更新。

## 2026-12-12 卡片列表合併、排序與副本卡難度

- 「查卡片」與「GS 排行」合併為「卡片列表」；舊網址（mode=list／mode=gs）都開啟合併後的列表。預設顯示一般卡片與普通副本卡，不含惡夢以上與英雄卡，兩個分頁的本機設定合為一份（沿用原 GS 排行設定）。
- 新增排序：GS 高→低、GS 低→高；選了有數值的屬性時自動改為該屬性高→低，可切換低→高。傷害依傷害 %、暴擊依暴擊率、HP 依 HP、護甲依護甲；攻擊力、命中與特殊效果只能依 GS 排序。沒有該數值的卡片排在最後；「同卡只留最高 GS」先取最高 GS 版本再排序。
- 「普通團本」「惡夢以上」與團本卡難度選單合併為「副本卡」選單：不顯示／普通／惡夢以下～地獄Ⅳ以下，列出普通到所選難度的每個版本。舊網址的單一難度（rd）改為「該難度以下」。

## 2026-12-12 篩選彈出視窗、部位分段切換、關卡說明摺疊

- 卡片頁「篩選」與裝備、關卡頁「更多篩選」改為彈出視窗：點 X、點視窗外或按 Esc 關閉，底部固定「清除所有篩選」與「顯示 N 筆」；手機從下方滑出。
- 卡片頁鑲嵌部位改為一排分段切換（全部、武器～頭飾）。
- 關卡展開後的週目掉落、怪物倍率、通關裝備、局內時間、前置條件與活動流程收進「關卡說明」，預設收起。

## 2026-12-12 週目選單加入改⁵＋N

- 卡片頁「週目」選單加入「改⁵＋1 以下」～「改⁵＋5 以下」：每張卡取能合到的最高等級（不超過所選），合不到的卡也一起比較；卡片列標出實際等級。原篩選面板的「合成等級」移除。
- 俄塞里斯卡片 改⁵＋3～＋5 依實測每級＋90 GS 推算為 420／510／600（試算，待驗證）。

## 2026-12-12 修正卡片類型篩選

- 小怪／小王／MVP 改依用戶端卡片等級表分類：封印系列（隱藏王）歸入 MVP，副本卡依首領／精英歸入 MVP／小王，另有 5 張王卡、1 張小王卡與 2 張英雄精英卡的歸類同步修正。

## 2026-12-12 移除公告區塊

- 移除卡片頁的「資料缺口」區塊與頁首、頁尾的徵求維護者公告。

## 2026-12-12 卡片頁篩選整理

- 卡片版本（一般卡片、普通團本、惡夢以上）、英雄卡與類型（小怪、小王、MVP）改為常駐在列表上方；選了惡夢以上才出現團本卡難度。
- 原本的「全部／一般卡／副本卡」分頁併入上述版本勾選。
- 「篩選」按鈕移到結果筆數旁，顯示已套用的條件數；「同卡片僅顯示最高 GS 版本」放在同一列。
- 英雄卡改為獨立開關，不受「一般卡片」影響；GS 排行預設隱藏英雄卡（與惡夢以上相同），查卡片預設顯示。

## 2026-12-12 V0.27.0／V0.27.1 合成手續費、雙手武器與轉蛋更新

- 卡片合成手續費：一般卡改為原價 ×0.1（例：第一級 80,000，原 800,000）；小王卡 ×0.2 待驗證；王卡與隱藏王維持原價。合成計算、卡片詳情升級表、新系統說明與卡片合成頁規則表同步改用倍率；副本難度卡合成同樣套用；副本＋N 路線沒有手續費計算，倍率是否適用尚未核對。
- 雙手武器：11 種類型的詞綴 ×2（詞綴表與下拉選單顯示已套用）、最多 8 孔（第 7、8 孔 1,300／2,100）、樂器與鞭子基本攻擊權重 0.55，裝備戰力採新舊公式取大者（舊 ×1.75、新 ×1.3）；單手、其他裝備孔數不變。
- 新增 V0.27.0／V0.27.1 更新說明：轉蛋新增神話 T11 與 25 款極稀有時裝、精煉礦石進獎池、T11 倍率 1.25；鐵匠的祝福；無限之塔改帳號共用；副本人數下限（普通 2、困難 3、地獄 6）與入場費減半；交易安全；修正項目。
- 職業平衡紀錄新增 0.27.1、0.27.0 兩個版本。
- 來源：V0.27.1 用戶端檔靜態解析（`docs/HANS_V0271_SOURCE.json`）。神話倍率、時裝與轉蛋機率、副本入場費減半後金額、小王卡倍率與副本＋N 的手續費倍率尚未驗證，頁面標示待驗證。

## 2026-12-12 第五章節慶關卡、節慶卡與英雄卡

- 圖鑑新增節慶關卡「冰原長夜」「新春聚會」與 20 隻怪物、12 件節慶裝備（固定詞綴與掉落）、2 組套裝。
- 卡片新增 6 張節慶卡與 41 張英雄卡：效果、週目與＋N 倍率、特殊能力、套裝與 GS。
- 經驗計算機加入兩個節慶關卡。
- 卡片頁篩選新增「隱藏英雄卡」（查卡片與 GS 排行；各自記住設定）。
- 修正：在卡片頁用全站搜尋開啟卡片時，不再把已儲存的篩選設定改回預設。
- 來源：V0.26.0 用戶端檔靜態解析（`docs/HANS_V0260_SOURCE.json`）。掉落與抽獎機率由伺服器設定，未推估。

## 2026-12-11 V0.26.0 公告

- 登錄官方 12/11 V0.26.0 公告（遊戲公告頁）。
- 活動頁新增第五章英雄模式（解鎖條件、三級戰力門檻起點、限定招式、T10・英雄保底、時裝與稱號）與英雄卡（張數、各級機率、合成與回收規則）。
- 活動頁新增轉蛋機（代幣來源、每週上限、單抽／十連、保底、代幣交易限制）與第五章節慶關卡「冰原長夜」「新春聚會」。
- 進階三轉新增自選招牌技能（開格轉生次數、更換費用與冷卻）。
- 交易頁新增時裝交易與招募、交易頻道；傷害公式補上 VIT、LUK 新效果與撿取裝備主屬性詞綴；沙之王朝套裝補註 T10・英雄裝備也算件數；卡片回收員補註不收英雄卡。
- 本版用戶端檔尚未匯入：職業平衡新倍率、第五章英雄模式各關門檻與倍率、英雄卡與節慶卡數值、節慶套裝、轉蛋獎池機率標示待驗證。

## 2026-12-11 俄塞里斯改⁵＋2 GS、卡圖放大、手機版部位篩選

- 俄塞里斯卡片（4144）改⁵＋2 顯示玩家實測 GS 330（三系相同），比照＋1＝240；＋3～＋5 仍未實測、不顯示。資料缺口、卡片詳情與合成頁說明同步更新。
- 卡片詳情的卡圖可點擊放大為全螢幕（支援手機），點任意處、關閉鈕或 Esc 收起。
- 手機版（寬度 1023px 以下）卡片頁的鑲嵌部位按鈕改為四欄兩排，不再需要橫向滑動才看得到飾品、頭飾。

## 2026-12-08 副本卡合成 GS

- 普通副本卡＋N 顯示 GS 試算（首領＋1～＋5、精英＋1～＋3）；特殊能力改用副本合成等級計分。惡夢以上難度不顯示。
- 核對：闇答萊屍卡片・副本＋2 的效果數值與 433 GS 和遊戲內顯示一致；其他卡片與等級尚未實測。

## 2026-12-07 V0.23.1 公告

- 登錄官方 12/7 V0.23.1 公告：副本今日剩餘次數恢復顯示（普通、惡夢、地獄分開）、第四章戰力門檻恢復、副本卡與俄塞里斯卡 +N 戰力分數修正。公告在伺服器 api/notice，不在客戶端程式檔內；客戶端程式檔版本與今早相同，新的戰力數值未驗證。
- 官方預告本週更新「超級初心者職業」與「進階三轉」，尚無內容。

## 2026-12-07 庇護卡片說明

- 資料缺口面板拿掉闇●神射手的庇護卡片；卡片詳情的待驗證說明改註明 GS 為玩家截圖的近戰職業顯示值，取得方式為玩家回報（第四章最後一關），尚未確認。

## 2026-12-07 卡片 4988 補登
- 文字修正：資料缺口與待驗證說明一律寫完整卡片名稱（俄塞里斯卡片、闇●騎士領主 賽依連卡片、闇●神射手的庇護卡片），不再只寫卡片編號；新系統說明頁的俄塞里斯舊說法改為已可合成。
- 卡片頁：新增「全部／一般卡／副本卡」快速分類與副本難度選單，移除卡片頁的「查團隊副本」按鈕；「資料缺口」面板重做並加入社群／Discord 找「大M」。
- 副本卡＋N 的特殊能力改讀副本＋N 等級；團本每日次數說明改為遊戲視窗的分開計算；GS 排行選合成等級時未確認的卡排在最後而非消失；4988、4144＋N、扣血超過 100% 與高難度副本卡＋N 補上待驗證；修正更新紀錄與副本合成頁的過時文字。
- 卡片頁介面修正：合成等級保留在網址、切週目會歸零、GS 排序跟著合成等級、還缺的資料獨佔一排、對照表欄寬與目前等級標示、試算標籤樣式。
- 卡片頁新增「還缺的資料・歡迎回報」說明，列出尚未證實的項目；對照表附回報提示。
- 卡片查詢：列表新增「合成等級」選單（依週目／改⁵＋1～＋5），整張列表直接顯示該級效果；卡片詳情新增「各級效果對照」，改⁵～＋N 一次看完；副本卡也能查＋1～＋5（首領最高＋5、精英最高＋3，依伺服器合成設定試算，標待驗證，GS 不顯示）。
- 卡片詳情：負面效果放大後最大 HP 減幅超過 100%（如賽依連改⁵＋5）加「待驗證」。遊戲實測負面效果會一起放大（賽依連改⁵＋1：傷害 +103.8%、最大 HP −34.6%，與 wiki 倍率 8.65 相符）。
- 俄塞里斯（4144）改⁵＋1：遊戲內卡片詳情實測 GS 240（復活 8 次、重生之怒 8 倍傷害）；＋2～＋5 的 GS 沒有實測，仍標待驗證、不顯示。
- 遊戲視窗核對（遠征副本管理員、卡片合成師、遠征隊長）：副本各難度王血、小怪血與傷害倍率、倒地上限、時限、每日次數（普通／惡夢／地獄分開計算）、首通免費；副本小王合成只到 +3；新增難度卡合成試算（惡夢→地獄Ⅳ，所需張數與手續費合計）；火靈拳刃（1258）職業改為盜賊，依遊戲資料；4988 標註玩家回報「第四章最後一關隱藏王」（未證實）。讀取方法見 `docs/HANS_LIVE_READ_METHODS.md`。

- 對照 2026-12-07 遊戲客戶端（main hz8777eef7／soul hz850be868），補上圖鑑缺漏的闇●神射手的庇護卡片（4988）：最大 HP +8%、傷害減免 +6%、閃避 +6%，特殊能力【開場庇護】前 10 秒無敵（PVP、公會戰、主戰場、世界王不生效）與尋寶率 +3%，合成階層為 MVP。
- 取得來源、副本倍率與 GS 係數尚未在客戶端找到對應，來源標為待確認（candidate），不寫成官方值。
- 特殊能力表由 17 級補到遊戲現行的 22 級（多出的 18～22 級為副本+1～+5），43 張卡前 17 級與遊戲逐項比對無差異；副本卡合成預覽的小王卡由 3 級補到 5 級（8.4／12.6／16.8／21／25.2）。
- 聖誕版裝備補上 39002／39007／39011／39045，並為 45 件聖誕版加上「冰雪地圖掉落」來源（登錄於 2026-12-07 客戶端 UA 表）。
- 卡 4144（歐西里斯）：12/6 遊戲公告確認「俄賽也可以 +N，每升一級每局多 2 次滿血復活」，客戶端以 6+2N 計算（改⁵＋1～＋5 為 8～16 次）；維基改為可合成並顯示此復活次數。GS 對應公式未核實，改⁵＋N 的 GS 先不顯示。

## 2026-12-06 V0.22.1 職業平衡與遠征規則

- 依兩版客戶端快照核對 25 職業的一般遠征倍率。職業平衡頁按職業系顯示前後值、相對增幅與團本倍率，實戰 DPS 待實測。
- 一般怪裝備拾取上限為一般遠征 150 × 人數、團本 100 × 人數，首領裝備與卡片另計。開場技能擴展至團本、世界王與無限塔初次進場。
- 補充副本減傷提示、主戰場誤判修正及連線改善。來源與驗證範圍見 [V0.22.1 稽核](docs/HANS_V0221_AUDIT.md)。

## 2026-12-06 — V0.22.0

- 波利卡新增固定特殊能力、進場觸發與開場技能選擇搜尋；10 轉與卡片各 +1，最多 +2，不增加 GS 或王卡尋寶率。
- 補充第四章節慶抽獎下修（機率未公開）、難度 ×1 建議與重連結算修正；聊天交易及跨大廳組隊、邀請權限。
- 來源與驗證：[V0.22.0 稽核](docs/HANS_V0220_AUDIT.md)。保留 V0.21.0 已核對的數值與未確認項目。


## 2026-12-05 — V0.21.0 第四章獎勵與 GS 修正

- V0.21.0 覆蓋下方較早的 V0.20.0 第四章規則。17 張卡片按原始登錄值套用專用分級、周目與合成倍率，七張王卡特殊能力更新；貝思波原卡試算 160 GS。
- 四關已開放，更新各自 GS 門檻；一周目 T9，二／三周目升 T10 機率 1%／3%（每場／日各限一件），四至六周目全 T10。品質、材料、怪量與經驗同步。
- 完整來源、稽核範圍及未確認事項：[V0.21.0 稽核](docs/HANS_V0210_AUDIT.md)。第四章強化版僅理論預覽（客戶端旗標關閉）；合成費用及實物結算待核。


## 2026-12-05 — 卡片 GS 快速篩選

- 卡片頁新增一般、普通團本及惡夢以上獨立勾選、卡片類型及精確高難度篩選；GS 預設排除惡夢以上，普通圖鑑預設全部。
- GS 排行可按基礎卡 ID 只保留已篩選結果中分數最高的版本（含跨週目及選填合成級別），詳情可切換所有已登錄版本。快速篩選偏好按瀏覽模式保存於本機，分享連結明確保存篩選與 GS 條件；保留既有來源、屬性、部位及計分公式。

## 2026-12-05 — 高難度裝備與第四章 T10

- 裝備與副本頁新增惡夢至地獄Ⅳ版本、難度篩選、版本分享連結；基礎能力、固定與隨機詞綴預覽、額外難度詞綴 GS。
- 第四章六週目 T10 條件升階（3%，每場／日各 1 件上限）、品質及進階材料倍率；210 個物品、224 筆掉落關聯與 8 個團本 487 筆裝備關聯均核對。
- T9/T10 公式、784 筆固定詞綴及 16 套套裝核對 V0.20.0。套裝最低 Tier 條件不受難度影響；暴擊傷害額外詞綴原始值、急速是否出現在難度詞綴、實際伺服器結算仍待核實。

## 2026-12-05 — 頭目增傷搜尋

- 卡片圖鑑、GS 排行及共用屬性篩選新增「頭目增傷」，與合成計算共用兩類頭目增傷定義；支援頭目／首領／Boss 增傷等搜尋詞，保留原始效果、數值與細項篩選。

## 2026-12-05 — 第四章圖鑑（V0.20.0）

- 新增四圖、41 種怪物、17 張卡片、七張特殊王卡能力與 210 件既有裝備的 224 筆掉落關聯。
- 六週目基礎 T9、各週目 GS、雙頭目、闖入王及怪物數據皆由同版官方公開來源核對。實際開放及 T10 機率待確認；經驗為自選理論試算。
- 補上來源版本、增量匯入器、圖書館與快取的查核紀錄，以及回歸測試。

## 2026-12-04 · 低分卡 GS 加分

- 玩家回報豹皮怪卡 改⁵＋1 為 109（維基 98）。客戶端 `RO_CARDFLOOR` 自 11/30 快照起，分數低於 20 × 等級倍率時補回差距的 25%（歐西里斯除外）。已加進 `cardScore`；團本卡套用後分數沒有變化（保底分數已達門檻）。

## 2026-12-03 · 6 件套裝部件掉落來源更正

- 玩家回報尼羅玫瑰取得方式錯誤。以 V0.19.1 soul（`hz84c9b7bd`）的 `UA` 比對全部 808 組怪物掉落，只有 6 組不符（2536、2645、2647、2683、5142、5420，皆由一般怪改為王）；只改這 6 筆 `public/data/catalog.json`。
- 注意：`import-hans-source.cjs` 仍讀較舊的快照，匯入腳本會從現有 catalog 沿用這 6 筆掉落（`audit.dropFix`），缺少時中止；快照更新到 V0.19.1 以上後移除該段。

## 2026-12-03 · V0.19.1 規則同步

- 公告紀錄補 V0.18.1～V0.19.1（僅公告摘要）。
- 交易專區依 V0.19.1 更新，試算上限 2,000,000,000。
- 背包／天賦頁／試煉洞窟費用、打孔綁定、套裝獎勵、MVP 卡擲骰、地獄／惡夢、塔頭飾樓層。
- 套裝表改取 V0.19.1 客戶端（新增 V0.18.4 的機率掉落地點）；擷取腳本改讀 `gearSetsLatest`。
- 冰凍術基礎傷害 20（匯入器先前沒解析到，快照未換）。

## 0.3.5 · 2026-12-02
- 新增：匿名進站統計多記進站時段、裝置類型（觸控／電腦）、來源網站類別、第一個進入的頁面，以及這次進站用過哪些功能（位元欄位，只記有沒有用過）。每次進站約寫 3～5 列 D1（舊的逐功能計數約 2.5 列／事件）。查看改在私人研究站「維基站況」頁，`/api/stats` 不再需要密碼，只回彙總數字；已結束的日子寫成一列每日摘要。D1 需先套用 `workers/usage/migrations/0002_visit_details.sql`（只加欄位與 `daily` 表）。
- 功能清單補上裝備套裝、活動與玩法、遊戲公告、合成計算四個頁面；頁尾說明同步更新。玩家可見功能與資料沒有變動，不新增 wiki-updates 條目。

## 0.3.4 · 2026-12-02
- 修正：匿名使用量統計改為只記每日進站人數。逐功能計數每個事件約寫 2.5 列 D1，12/1 約 4.5 萬事件讓帳號 D1 寫入達 109.9k／100k 並被 Cloudflare 暫時封鎖。前台每個分頁每天只送一次訊號，收集端同一工作階段重複送不寫入；舊資料表 counts、seen 保留不再寫入，不需要 migration。移除 `src/usage-events.ts`、`src/data/usage-features.json`，頁尾說明同步改為「只統計匿名的每日進站人數」。
- 玩家可見功能與資料沒有變動，因此不新增 wiki-updates 條目。

## 0.3.3 · 2026-12-01
- 更新：卡片合成改依 V0.18.7／V0.18.8 新規則（伺服器 cardsynth 設定，2026-12-01 讀取）：每一級所需張數一般 6／小王 5／王卡 3／隱藏王 3（改¹～改⁵ 與 ＋N 相同）；手續費改 5／10／20／40／60 萬與 ＋1～＋5 為 80／100／120／140／150 萬；＋N 上限一般與小王到 ＋3、王卡與隱藏王到 ＋5。新增「隱藏王」分級（4485／4487／4488／4490），倍率伺服器未列，暫用王卡欄（標試算）。
- 合成計算頁頂端標示規則版本與「最後更新」時間（建置時間，台灣時間）；超過上限的等級灰顯為「不開放」。卡片 GS 頁 ・改⁵＋N 試算依分級上限停在 ＋3／＋5。遊戲機制頁合成表、倍率表同步。

- 修正：卡片 GS 頁「改⁵＋N（試算）」改用依分級的實際倍率（一般／小王／王卡），遊戲機制頁合成表同步更新為公告與 V0.18.4 設定確認值。

- 新增卡片合成計算（`?page=fusion&attr=<屬性>`，卡片頁「卡片｜合成計算」分頁）：`src/card-fusion.ts`、`src/FusionPlanner.tsx`、`src/fusion.css`、`src/data/hans-card-fusion.json`。數值＝卡片原值 × 改⁵（3.5）及 +1～+5 倍率（一般／小王／王卡各一組），手續費與張數依 V0.18.4 伺服器合成設定（2026-12-01）。排除副本卡、+5 以後與不可合成卡（含歐西里斯 4144）。V0.18.0 新增 15 張卡待收錄。

## 0.3.2 · 2026-11-30 HANS V0.18.0 資料同步

- 遊戲公告與職業平衡分開：「職業 → 職業平衡」只列有職業倍率／技能數值變動的版本（5 個）；各版本完整公告、待驗證與快照紀錄移到頂部右上角「公告」按鈕（每頁都看得到，20 個版本）。測試腳本同步更新（版本預設、導覽數量）。
- 關卡頁拆分：「關卡｜經驗計算機｜活動與玩法」三個分頁；世界王、無限之塔、闖入 Boss、節慶說明從頁尾折疊區改成獨立分頁，經驗計算機入口從右上角按鈕改成分頁（網址不變）。
- 裝備頁篩選收斂：主列只留部位、職業、裝備等級；章節移進「更多篩選」，已套用的條件顯示為可個別移除的標籤。
- 版面調整：頂部分頁由 7 個減為 5 個（裝備、卡片、關卡、職業、遊戲機制）；「職業」下分技能／天賦／職業平衡（原「平衡紀錄」更名，網址不變）；套裝搬到「裝備 → 套裝」，可搜套裝或裝備名並依 Tier 篩選，遊戲機制內留連結。
- 12/01 公告（V0.18.1）核對：裝備套裝由 5 套補到客戶端 16 套（新增 T8～T10 共 11 套，含取得方式與自選套裝箱兌換），`extract-hans-gear-sets.cjs` 改讀 hans-20261130c；裝備詳情新增「所屬套裝」。其餘公告項目（難度鎖頭、擲骰框排序、背包擴充、帳號受限範圍）不影響數據。
- 11/30 夜間版（客戶端 main hz95c4c1a5／soul hze43c670f，遊戲內稱 V0.18.1）：卡片合成 ・改⁵＋1～＋5（倍率 3.64～4.2、張數 5／3、手續費 250～650 萬；原各級手續費改 8／20／40／80／100 萬）、個人副本「試煉洞窟」、打孔、補償卡 94441、卡片擲骰「需要」＋40 點，寫入遊戲機制「背包、上鎖與卡片合成」與副本頁；每日合成上限、各進度勳章數由伺服器決定，標待驗證。卡片 GS 頁可加列 ・改⁵＋1～＋5 試算（`plusCardScore`，倍率 3.5＋0.14×N 套進現有算法；排除特殊能力／逐周目表／閃避／副本卡；遊戲自述分數約乘同倍率，維基結果與之吻合但未逐張比對）。
- 11/30 夜間再更新（main hzc35de934／soul hzdd1eb156，已釘選為最新快照）：背包／倉庫篩選與格子標記、雲端存檔衝突合併；與 22:00 版比對沒有數值或平衡變動。
- 遊戲資料核對：別西卜卡（舊資料）、木奶一王 4144 改 4、俄塞里斯改 5 核對與遊戲一致；幽靈波利維持；風之刃與巴風特範圍遞減已補說明；暗之障壁停手原因待查。
- 新增：首領卡／蛋掉落率計算機（六項難度滑桿平均）、卡片 GS 最低值與全週目列表、闖入 Boss 出現時間（客戶端關卡腳本）；拳刃分類提示與全域範圍遞減算例；速查海報補上急速與施法急速說明。
- 維修後補充：副本入場費定案 2／2／5×3／8×3 萬、移除隊長分配、擺攤上架上限 30→100、背包可從角色頁擴充；裝備 GS 詞條速查圖（與計算機同一組權重）。

- 依 SHA 釘選的 V0.18.0 客戶端匯入第三章第 4 關「達納托斯之塔」：15 隻怪、16 件裝備（743）、15 張卡（258），特殊能力卡 4399／4488 與套裝「冥府之主」、靜止回血屬性、經驗資料；測試計數與雜湊釘選同步更新。
- 平衡紀錄新增 V0.18.0／V0.17.4：RO_JOBMULT 的副本／單人全域倍數、逐來源倍數、槍械普攻加成（客戶端資料），法師線 6 招技能更新，冰凍術改為造成傷害；巫師、賢者與公告衝突標「待驗證」。
- 副本頁新增入場費（定案 2／2／5×3／8×3 萬）、解除刻印、第三章周目解鎖。
- 遊戲機制新增「背包、上鎖與合成」與「裝備套裝」（`src/data/hans-gear-sets.json`）；組隊怪物合體更新舊說法。
- 用詞統一為暴擊、閃避、怪物，舊詞保留搜尋同義詞；新增共用「待驗證」標示樣式。
- 詳見 [V0.18.0 資料同步](docs/HANS_V0180_20261130.md)。

## 0.3.1 · 2026-11-30

- 數字欄位改用 `NumberInput`（可清空、聚焦全選、離開欄位才還原）：遊戲機制各試算、卡片回收員抽數、交易金額、經驗計算機 Job Lv／經驗進度；裝備 GS 試算 Tier 改下拉。
- 遊戲機制新增「裝備 GS 試算」（`src/EquipmentGsTool.tsx`、`estimateGs`）：輸入基礎能力、Tier、品質與詞條行算 GS；技能傷害詞綴需職業會該技能才計。以兩件 T8 傳說裝備（近戰類）驗證 183／194 一致。裝備詳情基礎 GS 區塊加連結。
- 裝備詳情新增基礎 GS（試算）：`src/equipment-gs.ts` 依 V0.17.3 客戶端 OC／PC／RC 公式（ATK／MATK 權重、DEF×1.98、固定效果換算、3×Tier×(1+0.25×品質)）算近戰、遠距、魔法三類；未含詞綴、精煉、升星、卡片、刻印；未與遊戲內逐件比對。
- 更正副本擲骰「需要」資格：V0.17.2 起為對王傷害 5% **或**攻擊時間足夠（其一即可）；V0.17.1 為兩項都要。11/30 比對官方 main/soul 檔（僅檔案雜湊與一段網域檢查改動，公告仍止於 V0.17.3），擲骰規則無新變動。攻擊時間門檻分鐘數、補師現行條件官方未寫。遊戲機制頁並精簡文字。
- 裝備詳情「隨機／可洗鍊詞綴」新增依品質顯示的詞綴順序（`v9` 產生順序：優良 能力值；稀有 能力值＋攻擊類；史詩 能力值×2＋攻擊類＋防禦類；傳說另加技能傷害），依 V0.17.3 靜態解析。
- 新增匿名功能使用量統計：`src/usage-tracker.ts`、`src/usage-events.ts`、`workers/usage`（Cloudflare Worker＋D1，只存每日計數，統計頁需密鑰）。建置帶 `VITE_USAGE_ENDPOINT` 才啟用；localhost 與請勿追蹤不統計。頁尾資料來源聲明加匿名統計說明。

## 0.3.0 · 2026-11-29 HANS 資料校正（正式發布）

- 忍者、神槍手天賦上限 50→70（`pointsByJob`；V0.17.3 遊戲程式的 Job 上限）。

- 依 SHA 釘選的 V0.17.3 客戶端靜態 AST 校正：蕭貪、12 個怪物名稱、8 個團隊副本、74 個三轉節點（另保存 11 段遊戲覆寫中文說明）、第二章周目倍率、21 筆聖誕裝備規則、4 個版本紀錄。
- `check:source` 改比對最新複核快照 `mechanicsLatest`。
- 移除影狼／朧、叛亂者二轉頁：V0.17.3 客戶端只以三轉（前置為忍者、神槍手）各登錄一次。職業數 41→39；舊分享連結以 `careerSlots` 保持相容，舊職業代碼導向三轉。
- 平衡覆寫層複核（V0.17.3）；技能百科為 5 個 `RO_NOAREA` 技能加註範圍加成併入傷害。
- 技能說明：匯入腳本改讀 `skillbal3` 的 `ST` 追加句；補反擊、阿修羅霸凰拳、睡魔陷阱、搖籃曲。
- 天賦效果說明：新增 `scripts/import-hans-talent-effects.cjs`（靜態 AST，套用共用模板、`RO_TB` 平衡包裝與 `TT` 覆寫）。三轉 522 節點由效果類型改為完整說明＋滿級值；二轉 86 個終極更新（前次校對只核對階級與步驟數值，未涵蓋終極的後續平衡）。
- 移除補師人數門檻及頁面上互相矛盾的說明。
- 詞條相容清單的神格部分改對 V0.17.3：9 招法師技能換成現行專屬效果、隱匿一行措辭、對應逐能力列與冰凍術／火箭術的範圍詞條；神格區塊標示核對版本（整份戰鬥資料版本號維持 0.15.1）。
- 詳見 [校正稽核](docs/HANS_DATA_AUDIT_20261129.md)。

## 0.3.0 · 2026-11-29

- 俄塞里斯卡詳情新增三項疊加規則及改 1＋改 5＝8 次的裝備面板例證；不調整 GS、原始能力或公式。

- 遊戲機制新增三組導覽與重要數字摘要，詳細規則和王卡改造原文可按需展開，回收試算收合選填保底欄位。

## 0.3.0-dev.29 · 2026-11-29

- 對照 HANS V0.17.1–V0.17.3 公告與 SHA 釘選的客戶端靜態 AST，新增怪物合體、組隊掉落、回收員及交易試算。
- 經驗計算機加入合體怪逐隻結算說明，更新 33 張 MVP 卡 231 筆官方繁中原文。
- 補登副本擲骰資格、普通怪隊伍共用裝備名額、補師治療 +25%、斐揚藍色傳送門及拍賣多詞搜尋。
- 新試算未預填伺服器機率、保底與交易費率；保留舊技能／卡片 GS 版本來源。
- Dev only，未發布正式站。

## 2026-11-28

- 複核元靈武士卡六週目 GS。按 HANS 客戶端順序先套用傷害詞條，再減去起始倍率。五週目遠程系改為 198 GS，其餘 17 組元靈武士分數維持一致。

## 0.3.0-dev.28 · 2026-11-27

- 對齊 HANS V0.16.0 第三章、裝備與王卡改版。新增地圖、裝備回查、六週目 GS 門檻及第三章 Base／Job 試算。
- 重新計算全卡 GS，新增 33 張特殊能力卡的改造說明、觸發及效果搜尋、三組套裝預覽。
- 加入 39 種寵物圖鑑、改造倍率試算、升級蛋及發現率說明。
- 官方索引涵蓋新增卡片、裝備與地圖圖片。詳見 [來源稽核](docs/HANS_CHAPTER3_20261127.md)。

## 2026-11-27 遊戲機制主導覽

- 戰鬥機制改名遊戲機制，桌面移至頁首，手機保留底部七項等寬導覽；舊 combat 深連結不變，裝備／卡片保留尋寶率捷徑。

## 2026-11-27 尋寶率與掉落機制

- 戰鬥機制加入尋寶率 FAQ、品質權重試算與王卡掉落說明；裝備／卡片圖鑑連至該區。核對維修後客戶端，區分品質與掉落率，未變更圖鑑掉落資料。

## 2026-11-27 經驗計算機實戰校準

- 預設 Base Lv60、怪物／事件 2000%，以單場總經驗排序；免填結算，移除清怪比例、遊戲速度及刷關耗時，保留開局進度。
- 核對 V0.16.0 來源，補上 Job ÷√怪物數量倍率，怪物潮供給只計一次；實戰校準限同關卡／週目，以實測與模型相對變化比較不同倍率。
- 新增理論擊殺數，未推測跨圖清怪效率；保留不同關卡的波次與最後首領排程。

## 2026-11-27 V0.16.0 平衡同步

- 新增 13 個三轉職業、67 招首領／菁英技能傷害倍率；獨立顯示於技能圖鑑與平衡紀錄，不變更基礎技能數值。
- 補登 11/27 副本、畫面及穩定性改善與 11/25 V0.15.2 公告。斐揚及第三章僅預告。

## 2026-11-27 公開維基更新紀錄

- 共用頁尾增加低調、預設收合的維基維護紀錄，收錄自 11/19 HANS 正式上線起的公開更新，按日期合併並可展開較早紀錄。
- 最後更新時間由建置注入，以台灣時間顯示日期與分鐘；不隨重新整理變動。

## 2026-11-26 屬性譯名與搜尋統一

- 卡片、裝備、天賦、戰鬥機制採用已核對 HANS 客戶端屬性名稱，包括雙倍投擲、範圍、暈眩機率及傷害減免。新增屬性 ID／新舊譯名與英文搜尋、雙倍投擲等屬性篩選。
- 保留既有數值、GS、掉落與配點，69 項單元測試通過。

## 2026-11-24 計算機用詞與預設值統一

- 急速不再限定換裝，額外增加與目前角色屬性預設 0，其他戰鬥計算機同步採零加成及明確範例。
- 經驗計算機補充總倍率、每場額外耗時、經驗倍率與比較示例，保留原公式與既有預設。

## 2026-11-24 戰鬥機制導航修正

- 修復四個工具選項點擊後被全站捲動還原覆蓋的問題；改為直接切換分頁、顯示選取狀態、保留輸入與既有分享連結。新增手機觸控與桌面點擊回歸測試。

## 2026-11-24 急速勘誤與互動戰鬥試算

- 修正裝備、卡片、三轉天賦、技能相性和榜單詞綴的急速顯示，分開施法急速；保留原始基礎冷卻及官方道具名稱、數值、GS。
- 戰鬥機制新增冷卻／換裝比較、技能搜尋與相性查詢、施法時間、範圍遞減、一般承傷四種互動試算。公式採 HANS V0.15.1 客戶端已核實規則，明示特例及實測限制。

## 2026-11-23 角色榜單更新與瀏覽器防護

- 支援管理員從本機更新各職業系戰力前五名，整批通過驗證後才發布。
- 首頁與角色榜單頁限制腳本、圖片來源與網路連線，並停止傳送來源網址。

## 2026-11-23 副本卡搜尋與 GS

- 一般卡與副本版使用各自的遊戲 ID、來源、效果與 GS。搜尋、排行、關卡掉落和詳情共用計分。獸人英雄一般版一週目為 30 GS，副本版為 92 GS，與遊戲內顯示值一致。
- 裝備、卡片、關卡和怪物掉落共用結果列。跨分類搜尋結果改為有結果時才顯示的摺疊區。

## 0.3.0-dev.26 — 2026-11-23（副本掉落查詢）

- 裝備、卡片及關卡都可依團隊副本搜尋與篩選。列表直接顯示副本 Tier、裝備適用職業與基礎屬性，以及副本卡的實際效果。

## 0.3.0-dev.25 — 2026-11-23（副本遠征與玩家回報）

- 「關卡」新增團隊副本。收錄 V0.15.0 正式開放的 8 關、289 筆裝備池關聯、15 張副本卡及各關首通和材料預覽。裝備、卡片詳情可反查副本。
- 上線免 GitHub 登入的 Tally 表單，頁首、頁尾、資料詳情及各副本都可回報或許願。回報集中在既有 Google Sheets。

## 0.3.0-dev.24 — 2026-11-22（卡片 GS 全卡稽核）
- 逐一對照 HANS V0.14.5 客戶端 202 張卡、347 個效果參數、三種權重、六週目倍率／Boss 保底，並以獨立公式校驗 188 × 6 × 3 = 3,384 組 GS，均無已核實差異；結果和未能驗證的副本卡限制記錄在 `docs/HANS_CARD_GS_AUDIT_20261122.md`。
- 歐西里斯 4144 官方用戶端例外仍會讓原始效果與 `cardScore` 六週目保持 +60，但依玩家回報先在**維基顯示層**試算乘上週目倍率（60／90／120／150／180／210 GS）。卡名後標「GS 待確認」、詳情解釋與官方規則的差異。僅影響此卡的預覽／詳情／GS 排行，不動其他 187 張一般卡與 15 張副本卡變體。
- 新增包含 202 卡來源指紋、347 效果數值及 3,384 組官方獨立算式對照的回歸測試；另測單卡待確認試算與 15 種副本變體，不公開遊戲原始 JS／素材。

## 2026-11-22 — V0.14.5 與職業系瀏覽

- 平衡紀錄新增 29 個職業的整體傷害倍率、6 招神槍手系技能的前後數值，並同步更新技能圖鑑。
- 改用版本選單和職業系按鈕，單頁只顯示選定職業系，共用技能合併成一列。

## 2026-11-22 — 平衡紀錄依職業瀏覽

- 平衡紀錄按一、二、三轉排列職業，可展開特定職業查看技能變動。

## 0.3.0-dev.21 — 2026-11-22

- 新增「平衡紀錄」，收錄 11/13 起 HANS 戰鬥相關公告，並列出 V0.14.1、V0.14.3 的冷卻與基礎傷害變動。
- 技能圖鑑更新至 HANS V0.14.4，244 種技能均有繁中介紹。基礎值採可靜態核對的客戶端設定。

## 0.3.0-dev.20 — 2026-11-22

- 裝備詳情與關卡篩選共用 HANS 職業中文名稱，補齊技能名稱、技能標籤及少數裝備與怪物漏譯。
- 增補第二章解鎖、節慶機制、無限之塔進度和世界王公告。
- 核對 11/22 晚間用戶端，收錄 8 個團隊副本、15 張副本版卡片及其效果倍率。實際開放、個別獎池與掉落仍以遊戲內為準。

## 0.3.0-dev.19 — 2026-11-21 (sticky desktop talent inspector)

- Keep the **selected desktop skill description panel visible beneath the fixed site header** as users scroll down long talent trees. Only the active inspector becomes sticky; an empty placeholder remains in normal document flow.
- Remove the desktop-only talent page overflow clipping that prevented CSS sticky, reserve 76px under the real header and limit expanded detail height/scroll to preserve tree interaction. Do not change the existing mobile bottom inspector.
- Preserve all 50/50/70 point budgets, skill ranks, prerequisites, mouse left/right-click allocation, compact share URLs and source data. Regression check a 50/50 Crusader share link and browser scrolling at desktop 761/900/1280px plus mobile 320–430px.

## 0.3.0-dev.18 — 2026-11-21 (make all HANS Chapter 2 stages discoverable)

- Confirm the audited HANS catalog already includes five Chapter 2 maps (Lv 71–99), 34 normal-monster and 24 Boss stage appearances, 229 verified equipment/card stage-drop references, six-lap T6–8 tiers and source-derived GS limits. No source registration or drop chance is invented or replaced.
- Split the stages page into chapter-filtered navigation: **全部章節（17）／第二章（5）／第一章（12）** and distinct grouped sections, with Chapter 2 first in the default combined view. Chapter selection is shareable via `?page=stages&ch=2`, including back/forward/reload compatibility.
- Expanded stages now expose native HANS normal monster and Boss pools, including marked intruder bosses, with links to the existing monster detail and drop cross-references. Preserve the existing per-stage equipment/card filters, artwork, level bands, six-lap Tier/GS and source verification state.
- Add regression tests for all five Chapter 2 stages, 229 stage-drop references, all six lap GS/tier tables, grouping and legacy type filters, and mobile browser coverage for Chapter 2 display, monster details and short-link reload.

## 0.3.0-dev.17 — 2026-11-21 (Chinese-first HANS talent descriptions)

- Fix the third-job talent screen showing raw English: all 16 jobs and 48 branches now display Chinese job/branch descriptions, 192 Chinese path labels with Chinese mechanic summaries, and 1,488 distinguishable Chinese-first talent labels. Preserve the audited English original names under expanded information for comparison rather than falsely claiming official translations.
- Reuse the verified HANS `skills.json` name registry for the 96 third-job learn-skill nodes and job-skill tooltip labels; include only source-backed Traditional Chinese skill descriptions when available. Non-skill talent and path labels are **editorial functional descriptions**, not official HANS translations.
- Read the audited `talents.json` and `skills.json` together at runtime; leave raw game data, talents IDs, icons, point caps, prerequisites, sharing format and source hash unchanged. Normalize existing Flee/EXP/INT abbreviations in one-/two-job descriptions without inventing attributes.
- Add four localization regressions checking all 41 jobs, 1,488 translated labels, 192 paths, 96 official skill names, source-mismatch behavior, branch name uniqueness and share identifier invariants.

## 0.3.0-dev.16 — 2026-11-21 (simplify card GS scoring selector)

- Replace the 41-job native `計算職業` select in the card detail with three touch-friendly, dark-themed scoring group buttons: **近戰系／魔法系／遠程系**.
- Ground each button in HANS `lapRules.jobs[].scaling` and `lapRules.scoring.classes` (melee 20, magic 10, ranged 11); retain 41-job source mapping and the original `cardScore()` calculation, lap rules, Osiris exception and mini/MVP floors.
- Preserve `gsjob` deep links for earlier first/second/third professions: e.g. `gsjob=wizard` and `gsjob=warlock` still select Magic with exactly the prior GS. New selection uses a source-backed first-job representative and updates the URL.
- Add 188-card × six-lap × 41-job invariant tests for every class having identical results within its shared weights; browser checks for three buttons, legacy URLs, reload, lap and mobile layouts at 320/375/390/430px.
- Do not imply the HANS-derived estimated GS has been separately calibrated against every live in-game card; only the interface is simplified. Resolves GitHub Issue #12.


## 0.3.0-dev.15 — 2026-11-21 (career-path-first skill encyclopedia)

- Replace the long first/second/third career dropdown with **nine starter-job buttons and their one or two genuine HANS career paths**. Selecting a base immediately opens its first path; switching paths displays only that first/second/third lineage. The grid folds into a compact header until “更換職業” is selected.
- Handle unusual Ninja and Gunslinger progression from audited job base/rank relationships instead of guessing branches. Keep skill names, icons, 244-skill registration, and data provenance unchanged.
- Show **no giant skill list on an initial visit** with no route; a direct skill name/description search instead searches globally (deduplicated), with optional job-name shortcuts and stage filters.
- Remember the last selected path in local storage, while respecting explicit old `sj`/`sk` deep links and browser history. Class/path changes push history; typing changes replace URL to avoid cluttering history.
- Extend unit/browser regressions for nine roots, sixteen routes, Ninja/Gunslinger, global search, empty start, legacy share links, last-used route recovery, keyboard focus, 320–430px mobile layouts and desktop navigation.
- 關卡掉落篩選（GitHub Issue #11）與卡片 GS 職業選單（GitHub Issue #12）仍待改善。


## 0.3.0-dev.14 — 2026-11-21 (collapsible job picker and verified third-job Chinese names)

- Replace iOS native 41-item class select with a compact, height-bounded in-page accordion: all jobs / first / second / third. One stage expands at a time; choice, Escape or tapping outside closes the picker; keyboard and mobile touch remain supported.
- Remove visible second-job “開發中” tags in both skill encyclopedia and talent simulator, without deleting upstream provenance or altering talent/job logic.
- Fix source parser to read SHA-verified `Object.assign(aA,{...})` appended HANS translations as well as the initial translation dictionaries. Confirm all 96 third-job skill titles have native HANS Traditional Chinese names (e.g. 彗星術, 讚頌, 迴旋斬) while original English remains searchable.
- Add source-backed unit and public build assertions for all 96 third-job translations, expanded accordion/browser tests and an updated data URL to avoid stale cached skills.json.
- Preserve existing class routes, three-stage talent sharing and HANS-only safety policy.


## 0.3.0-dev.13 — 2026-11-21 (HANS class skill encyclopedia)

- Add a separate fifth navigation page “技能” to search registered first-, second-, and third-job skills, separate from the talent-point simulator. Selecting a job shows its corresponding transfer path, while filters support all/first/second/third and Chinese or English skill search.
- Statically extract 41 professions, 256 job-skill references (244 unique registered skills), official HANS skill names/icons, 170 confirmed Traditional Chinese effect descriptions, 101 upgrade descriptions, and 180 source-backed base cooldown values. All imports are SHA-pinned to the audited HANS game snapshot; no game bundle or icon assets are distributed.
- Make skill cards expandable with verified effect text, cooldown, tags, source notes, unavailable-description labels and shareable `?page=skills&sj=...&sk=...` links.
- Improve five-item mobile/desktop navigation fit without changing existing four-page behavior; retain legacy card/stage/talent URLs.
- Add new HANS skill catalog unit tests, published-asset safety checks, and Chrome responsive/real skill-icon/deep-link tests.
- 「依關卡看掉落搜尋與篩選」待改善項目見 GitHub Issue #11。


## 0.3.0-dev.12 — 2026-11-20 (unified HANS dark theme and site usability)

- Restyle all talent simulator surfaces against the site’s existing dark slate / mint tokens, retaining official HANS images, card status, tree paths, direct allocation and responsive split/stack behavior. Larger touch targets and accessible focus states are preserved.
- Document interface improvements and verification coverage for all four pages.
- Display labels for active advanced filters even when the drawer is collapsed, and provide a one-click filter/search reset on empty results.
- Improve equipment/card detail dialog accessibility: focus opens on its close control, Escape dismisses, keyboard Tab stays in the dialog, and focus returns to the originating card when available.
- Extend Chrome smoke tests for cross-page visual consistency, empty-state recovery, keyboard dialog operation, existing HANS art and talent share links.


## 0.3.0-dev.11 — 2026-11-20 (fixed talent inspector and direct desktop allocation)

- Replace the mouse-following 200ms hover popup with a fixed-height, in-flow desktop inspector above all three talent trees; hover and keyboard focus update the inspector, never overlay another skill icon.
- Keep desktop direct left-click +1 / right-click -1 and keyboard + / - / Esc; allow continuous allocations without repositioning the pointer around a floating tooltip.
- Mobile keeps tap-to-select and bottom navigation-safe compact allocation bar, with a separate intentional expansion for full skill notes and prerequisites.
- Remove obsolete position calculations, hover dismissal timers and extra popup interaction controls; reserve desktop inspector height to avoid layout jumps.
- Extend responsive browser tests with continuous left/right-click allocations, fixed inspector bounds, persistent preview and full-detail expansion without obscuring the tree.


## 0.3.0-dev.10 — 2026-11-20 (six-lap cards, per-job GS and stage tiers)

- Import audited HANS lap multipliers, card ID offsets, exception card IDs, scoring weights and 41 job scaling profiles; retain 188 canonical cards with raw modifier metadata, rather than copying thousands of variants.
- Add lap-aware card lists and detailed card view, preserving the chosen lap in URL; card details include effects for that lap and computed GS contribution for a selected job, including boss score floors and special unscaled cards.
- Add stage lap picker showing the source-derived tier and GS entry requirement for all 17 stages; Chapter 2 uses its separate progression and story-only instances do not fake higher laps.
- Keep equipment pages focused on source, base effects and gear tier, explicitly distinguishing random quality, refine and star enhancements rather than inventing per-item fixed GS.
- Extend unit tests across all 188 cards × six laps × 41 jobs and browser smoke regressions for card display, GS, lap deep links, stage thresholds and responsive layouts.
- Keep static HANS-only SHA source checks, publicly unbundled artwork, and original talent share links.


## 0.3.0-dev.9 — 2026-11-20 (map previews, cards and streamlined filters)

- Remove the duplicate talent “分享配點” action; keep a single primary “複製連結” button for the existing compact three-rank share URL.
- Read stage map IDs and thumbnails from the SHA-audited HANS stage rules and manifest; display 17 source-hosted minimaps with image-error fallback, without shipping artwork.
- Show the HANS card socket slot in card lists and stage drops, with a dedicated card socket filter and consistent detail labels.
- Consolidate card/combat stat filters into shared character, combat and survival groups; migrate legacy card effect links.
- Make all 17 stages discoverable by default; add All, Normal, Event and Story filters while retaining compatibility with legacy open=1 links.
- Extend unit and browser regressions for stage categories, official images, card sockets, old links and mobile widths.


## 0.3.0-dev.8 — 2026-11-20 (career-wide talent planning and short share links)

- Reduce desktop talent hover dismissal from 320ms to 200ms without losing popup re-entry grace.
- Keep one first/second/third-job progression together; switching between compatible stages retains independent build allocations, with explicit stage buttons and specialization selectors.
- Replace lengthy v1 single-stage share URLs with compact stateless `?t=` links that encode all three stages using a sparse scheme with revision and checksum validation; old links remain readable.
- Make full reset clear all three stages while preserving the selected career; add targeted unit and responsive browser regressions for restoration, sharing and 200ms dismissal.


## 0.3.0-dev.7 — 2026-11-20 (talent popup placement and hover grace)

- Move desktop talent details below the hovered skill and center horizontally; clamp to viewport edges and flip above only when below has insufficient space.
- Close desktop details after a 320 ms mouse-leave grace period. Entering the popover cancels dismissal so its allocation buttons remain usable; leaving the popover restarts the timer.
- Keep keyboard controls and the separate mobile bottom-sheet interaction unchanged. Add browser regression coverage for positioning, delayed dismissal and interaction inside the popup.


## 0.3.0-dev.6 — 2026-11-20 (HANS talent tree desktop and mobile interactions)

- Refined the skill-tree interface against HANS's official talent layout while preserving its actual branch positions, source icons and connecting paths.
- Desktop: hovering or keyboard focus previews the selected talent in a nearby viewport-clamped panel, left click allocates, right click unallocates (without browser context menu), +/- keyboard shortcuts and Escape to dismiss; Shift+click also unallocates.
- Mobile: first tap only selects and previews without changing points; explicit 48px +/- controls manage allocations in a compact bottom sheet, with optional expanded prerequisites and effects.
- Made branch switching sticky on mobile and reduced nonessential skill-bar clutter; respected the bottom navigation and small 320px viewports.
- Extended Playwright coverage for pointer/touch, right-click, keyboard, popover placement, share URL, resets, mobile details and sticky tabs, while keeping original remote image loading and validation rules.


## 0.3.0-dev.5 — 2026-11-20

- Verify HANS card drops against the monster-kill routine and include four intruder boss routes.
- Link card and equipment sources to shareable, expanded stage views, including seasonal maps. Keep card effects applied in the stage view and clarify the regular expedition filter.
- Add an explicit reset for all points in the current talent tree, including the build in the URL.

## 0.3.0-dev.4 — 2026-11-20 (desktop navigation fix)

- Fixed missing desktop navigation: the single four-tab menu had been hidden at widths above 760px.
- Placed the category menu in the header for desktop layouts, retaining the existing fixed bottom bar on phones without duplicate navigation state.
- Added responsive desktop 761/900/1280px visibility, overflow and four-page click-through browser regression tests, plus mobile fixed-position navigation checks.


## 0.3.0-dev.3 — 2026-11-20 (visible HANS item/card/talent icons)

- Restored public page source-linked artwork for equipment, cards, and all first/second/third-job talent tiles; the previous VITE_PUBLIC_MODE image guard mistakenly left every public entry as a generic icon.
- Image requests use HANS allowlisted HTTPS icon/item/card URLs; missing assets fall back to local Lucide icons. Equipment list thumbnails are larger for recognition.
- Public Git and Pages artifact still ship zero HANS image files. The copyright notice explicitly states remote referencing does not grant image reuse rights.
- Isolated Chrome regression checks successful load for all four art categories, mobile widths and safe remote URL destinations.


## 0.3.0-dev.2 — 2026-11-20 (HANS third-job talent trees; published to Pages)

- Added 16 game-registered third jobs, 48 third-job branches and 1,488 talent nodes by static AST inspection of a pinned HANS game bundle; 41 total jobs, 123 branches, 3,168 talents.
- Third jobs use separate 70-point caps, 12-row tree layouts, 55-point ultimate unlock tiers, specialization and path-exclusive point validation.
- Added source-checked job names, icons metadata, rank limits, basic effect summaries and readable Chinese job/branch labels. No game code or artwork shipped.
- Preserved source job ID for the two HANS second/third ID collisions (`kagerou`, `rebellion`) while giving the simulator distinct share IDs.
- Added tests for all 48 ultimate routes, share restore and third-job mobile layouts; the standalone HANS talent page still lists only first/second jobs, so third-job source and validation limits are explicit.


## 0.3.0-dev.1 — 2026-11-20 (HANS-style 25-job talent tree redesign)

- Rebuilt the talent screen around HANS's actual three-tree layout, tier lines, dependency connectors, icon tiles, and contextual skill details; mobile now uses compact job selection and branch switching.
- Added 16 second-job trees alongside 9 first jobs: 25 officially listed jobs, 75 branches and 1,680 nodes, including descriptions, rank limits and prerequisites.
- Added second-job one-branch specialization and mutually exclusive skill paths. Second jobs are visibly marked as in development by HANS; third-job trees are not yet on the official talent page.
- Kept versioned share links, reset and point allocations. Public build uses original vector substitutes; only private Dev may request HANS's remote artwork.
- Updated normalization workflow and responsive browser regression tests, with no game JS or icon image bundles distributed.

## 0.3.0-dev — 2026-11-20 (first-job talent simulator preview)

- Added a fourth Talents tab with nine HANS first-job trees, 27 branches and 444 audited talent nodes.
- Added 50-point budgeting, prerequisite/tier enforcement, increment/decrement, reset, build serialization and revision-checked share links.
- Added isolated AST-only HANS talent topology importer and source hash pinning, without redistributing game scripts or unlicensed images.
- Added four talent tests and responsive Chrome smoke tests at 320/375/390/430px.
- Second/third-job trees, individual talent effects and original artwork remain pending verification. Available in the Dev preview.

## 0.2.1 — 2026-11-19 (HANS fan wiki organization migration)

- Transferred original repository to the `hans-ro-fanwiki` GitHub Organization while retaining repository ID, Git history, Issues, PRs, and branches.
- Renamed the same repository to `hans-ro-fanwiki.github.io` for a short GitHub Pages organization homepage URL.
- Updated website name to **RO 倖存者｜HANS 粉絲維基** and emphasized independent, nonofficial fan production.
- Updated canonical, attribution/footer, issue-reporting, and source-code links for the new organization URL.
- No HANS game data or images changed in this release.

## 0.2.0 — 2026-11-19 (HANS production release)

- Complete pivot to HANS-only RO Survivors wiki, retaining repository and mobile layout.
- Removed previous Coffee-based catalog, photos, acquisition audits, scripts and tests from active branch.
- Static-imported HANS registrations and source tables: 523 equipment, 188 cards, 195 monsters, 17 stages.
- Implemented actual HANS stat modifier decoding for attribute filters, plus Chapter 2 Tier presentation.
- Retained unknown-source filtering, card-source uncertainty, stage-based reverse lookup and HANS-only version checks.
- Removed prior fan-thumbnail assets; public build explicitly blocks unreviewed image publication.
- Rebuilt automated tests, public artifact safety check and change-detection origin.
- Renamed website to「RO 倖存者｜漢斯服維基」, repository and Pages path to `ro-survivors-hans-wiki`, and published the HANS-only catalog.
