# 公式索引
以下為程式模型索引，不是遊戲實測證明。詳細研究以Issue追加紀錄為準。
|公式|來源檔|證據/限制|
|---|---|---|
|裝備難度|equipment-difficulty.ts、hans-equipment-difficulty.json|歷史0.20.0/0.21.0混合；地獄V掉落與IV擲骰分開|
|詞綴|equipment-stats.ts|raw=(tier+1)*affixMultiplier*base；主屬性先round再倍率round；雙手浮點邊界待核|
|GS|equipment-gs.ts|裝備/卡/雙手/盾分支；卡GS用差值；未知權重待核|
|角色素質|loadout-attributes.ts|分配超99半效，裝備額外點不同；觀測面板避免雙計|
|冷卻/暴擊|combat-calculators.ts|歷史0.15.1；冷卻base/(1+haste/100)再模式倍率|
|攻擊|damage-formula.ts|歷史0.19.1；atk/15.46分段模型|
|技能/天賦|loadout-damage.ts、loadout-talents.ts、skills.ts|條件及learn節點未全接|
|升階|jerry-card-ascension.ts、loadout-cost.ts|12/22普通5,4,3,2,2；隱藏3每階；歷史配方不可混用|
|伏擊|#11、#6|合成案例100萬×2.92，四鄰×0.8，總1226.4萬；非實測|
|惡魔之連|#11|名稱/ID未核，不等同惡魔之鐮或能量線|
|39特效|#6、loadout-training-triggers.ts|初步模型案例已記錄，未逐一驗證|
新增公式必填ID、版本、來源、變數單位、順序、觸發、邊界、可信度、fixture及實測差異。trace由引擎輸出。
