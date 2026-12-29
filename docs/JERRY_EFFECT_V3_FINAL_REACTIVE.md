# JERRY V3 最後反應事件批次

4590、4674、4676、4690、4692 為既有 catalog 普通卡。使用基準參數註冊階 1–22，文案來源 4590 為 HANS 登錄描述，其餘為 0.28.40 hans-card-sets.json；輸出保留各自來源版本/SHA，不宣稱同版 Jerry 實戰、合法實裝或實際總量。

|卡片|有據參考計算|保留待核|
|---|---|---|
|4590 夢魘標記|明示活目標和事前標記是否生效及層數；6層門檻、非頭目睡1.5秒、承傷倍率 1+amp 持續5秒。S10 四個確切成員齊備、實際 kill 事件、3m範圍活目標各1層，已裝4590才使用其效果|不推過期/重置/首層、頭目 amp 適用性、S11 額外重複；沒有4590的純S10由獨立套裝層處理，不重複整套效果|
|4674 女僕長命令|非頭目活目標、明示目前魅惑ID清單、上限3、獨立roll 6%、3秒控制|不假設 refresh/替代、AI 傷害或 S2 改上限；PVP/主戰場/世界王明列禁用，公會戰未核|
|4676 變異祝福|明示先前槽、max HP、入傷基礎；存入25%、容量15% max HP；滿槽且明示真正轉盾/衝擊後才算確切槽×倍率範圍傷害|未知盾量須 caller 明示，不從槽值冒認為盾量，不當作減傷、HP變化或推算reset/overflow；S4 血脈、S1及S2另層處理|
|4690 憤怒化身|明示合格受擊前計數14→15、CD ready，6秒怒狀態/傷害倍率分列；提供實際普攻前傷害與已確認可濺射的活目標才算 splash|CD35初相位/計數回饋/重置不推；沒有範圍資料不指定半徑。S6兩件提高4990化身疊層速度，不等同4690受擊計數加速|
|4692 不死之身|明示致命實際事件及CD ready，5秒不死窗、吸血率；明示實際合格傷害得到吸血候選請求，實際入HP需另明示。匹配實際消失事件、滿HP與當時HP，嚴格 <20% 符合倒下條件|不生成死亡、實際HP、不死留血量、吸血上限或初始 CD120。S6 四件精確成員及明示魔王形態事件，只記錄條件與相符致命事件，不推直接觸發是否繞過CD、不排程90秒/暗影彈/25%全局增傷或重複整套效果|

接口 `replayFinalReactive({schema:EFFECT_FINAL_REACTIVE_SCHEMA,mode,cards,events})`，輸入 start(time=0)、hit、kill、hurt、basic-hit、s6-form、fatal、lifesteal-hit、undying-expire，事件ID唯一、有序，明示 evidence observed/scenario 以及 eligible。各 mark、盾槽、受擊計數、魅惑、CD、傷害、HP、實際事件及目標由 caller 提供，不把預測當事實。S10/S6 成員以獨立 exact catalog ID 計數（普通無特殊能力登錄的套裝卡仍然是有效成員）；任意 raid offset、混合英雄/重複造成作用歧義保持 unknown。S10/S6 資料源為 hans-card-sets.json V0.28.40，SHA 82ee032e87dc72c597f3dd1a362a559803fbb5fa12e4e63b039bc2028447c39f。

輸出 referenceOnly，count、control、modifier、energy、shield、damage、state、lifesteal、survival、eligibility 明確分開。不生成暴擊、命中、敵人死亡、HP/卡冊/角色/GS/版本／凍結歷史變化，不合計 DPS。合成測試不等於遊戲實測。
