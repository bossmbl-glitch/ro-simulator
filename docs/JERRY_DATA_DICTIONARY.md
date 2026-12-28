# 共用資料字典
下列為語義契約，實際TS欄位以相關檔案為準，不強制重命名。
|概念|現有/候選來源|單位與約束|
|---|---|---|
|版本ID|version-core|不可變字串；current指標獨立|
|規則cell|version-core|known/unknown/missing/not-existent；來源與可信度|
|卡片key|CardLoadout/card-loadout|沿用既有複合ID，不以顯示名稱當主鍵|
|owned|Storage|卡冊非負安全整數；不得含模擬卡|
|occupied|inventory-ledger|實際角色孔位；尚待遊戲規則|
|Draft|CardLoadout|模擬配置；職業、周目、裝備、素質、天賦、卡、武器方案|
|characters|simulation-workspace|角色穩定ID；名稱非唯一鍵|
|GS|equipment-gs|分數，非傷害|
|DPS|damage-event-ledger|傷害/秒；時間窗明確|
|傷害事件|damage-event-ledger|唯一ID、版本、技能、特效、目標、時間、金額；父子關係不雙計|
|交易|inventory-ledger|唯一ID、revision、操作、前後值、撤銷依賴|
|價格|cardPrices|既有遊戲幣單位；未知非0|
|備份|ro-card-loadout-v1|既有四存檔、draft、owned、配方、價格；候選選填characters/journal|
百分比必標百分點或倍率；HP最大/目前/加成分開。不得猜測缺失欄位；新欄位先定預設、驗證、遷移、測試。
