# HANS V0.22.0 全站增量稽核（2026-12-06）

來源：同版官方首頁及客戶端公開 main / soul / manifest，見 [HANS_V0220_SOURCE.json](HANS_V0220_SOURCE.json)。原始快照在本機 Git ignored 目錄 C:/AI-Workspace/wiki-chapter4-live/evidence/hans-20261206；上一版在同工作樹 evidence/hans-live。只做 AST 靜態分析，不執行上游程式、不登入帳號、不發布原始 bundle。

重現（從 repo 根目錄）：
```powershell
node scripts/audit-hans-v0220.cjs --previous=C:/AI-Workspace/wiki-chapter4-live/evidence/hans-live --snapshot=C:/AI-Workspace/wiki-chapter4-live/evidence/hans-20261206
```
兩版來源與 SHA-256 分別保存，不覆蓋 V0.21.0 歷史快照。資料投影 src/data/hans-v0220.json。

## 核對結果

- 276 筆官方卡片註冊（維基 275，未收錄 4988 仍未確認來源），只有 4001 波利卡新增固定特殊能力；原本 3% 閃避、2% 暴擊率不變。官方 RO_OSK / RO_OSKB：進場時穿著任一含波利卡的裝備多選一次，改造／合成不增加次數；10 轉以上另加一次，最多兩次。對戰、塔、團本、世界王不適用，重連不重發。
- 不把波利固定特殊能力混入王卡 discovery 或數值 GS 模型。搜尋「波利的好奇心」「開場技能選擇」及進場觸發；原卡與改造顯示同一固定說明。
- 其餘卡片註冊、第四章 17 卡倍率及各改級、42 張特殊能力的參數、GS 權重與公式、743 件裝備登錄、784 筆固定詞綴、怪物及掉落、周目與門檻、8 個團本裝備池、16 套套裝、素材清單均與 V0.21.0 核對快照相符。保留原先來源標記，不做無依據重算。
- V0.22.0 官方公告：第四章建議難度 ×1，節慶抽獎卡片率下修（未公布精確數值）；修正重新連線／登入後戰利品漏算。客戶端 c4x.on 仍 false；強化 T10 實際啟用未核實。
- 聊天點玩家名稱發起交易／邀請組隊；跨大廳邀請可接受並移動或留在原大廳；密語設定分別控制交易、組隊邀請對象（所有人／好友／不接受）。
- 仍未逐一實測伺服器結算、全部技能實戰效果及第四章節慶精確機率。原有合成費用／資格、高難度額外詞綴等不確定項目不變。

驗證：npm run typecheck、npm test、VITE_PUBLIC_MODE=1 npm run build、node scripts/verify-public-dist.mjs。版本與發版狀態以 Git/Actions 為準。
