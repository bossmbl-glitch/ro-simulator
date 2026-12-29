# JERRY V3 命中／計數第四批參考事件

4526、4529、4582、4592 皆為現有 catalog 的普通怪物掉落卡，不允許任意副本偏移或英雄版本 fallback；數值直接取各精確登錄階 1–22 的既有參數表及 HANS 登錄文案版本/SHA，非同版 Jerry 實戰證據。登錄階不作實裝合法性的宣告。

| 卡片 | 模型可核算／有據 | 明確待核 |
|---|---|---|
|4526 深淵潮湧|合格命中前計數 9→10；明示效果中心及距離 3 公尺內活目標；獨立明示傷害基礎 × per-level mult|不推定首計數／重置／回饋、平均傷害或觸發擊的基礎、中心；搭配 4591 的 setMult=1.3 登錄存在，作用順序和成立條件未核（有配對則不套裸卡傷害）|
|4529 蠻牛衝撞|合格命中、獨立 RNG roll、已確認 ready、已知最短 CD、2 公尺內活目標；明示基礎成乘倍率|初始相位未知，未提供 roll 只列資格；不推定衝撞中心、距離和傷害基礎|
|4582 狂笑震地|合格命中前計數 7→8；範圍傷害、非頭目暈眩和攻速 additiveRate / 4 秒狀態分列|不假設攻速能直接轉 DPS、重複觸發的疊層或刷新；無傷害基礎時只可保留控制／攻速可核資訊|
|4592 死亡翻滾|合格命中前計數 5→6 且明示 ready，記錄四次待明示 bite；每次必須有同 triggerEventId、ordinal 1–4、同一活目標、各自基礎；per-bite mult 精確如登錄階6=2.1487，不使用文案四捨五入 2.15 計算|不產生未提供的四次事件、不自動套回饋計數、重置、CD 或 gap 排程；登錄 gap=0.2/CD=1 是證據欄位，供應事件時間矛盾保持 unknown；S11 2件25%/3件50%，再擊60% 傷害有登錄，但作用於整次序列還是單咬未知，僅列機率/roll資格、不生額外傷害|

`replayEffectHitExtra({schema:EFFECT_HIT_EXTRA_SCHEMA,mode,cards,events})` 輸入 start(time=0)、hit、bite，事件 ID 唯一、時間有序、caller 指定 evidence observed/scenario。命中是否合格須明示；計數 before 是各卡實際/情境數值，獨立，不由上一擊或特效傷害推論。半徑清單每個目標距離均以 caller 確認中心為準；未有基礎不推估傷害。

S11 的資料來源為 `hans-card-sets.json` V0.28.40，來源 SHA 82ee032e87dc72c597f3dd1a362a559803fbb5fa12e4e63b039bc2028447c39f。正確成員為 4592/4590/4591，同類重複與混用版本不假設，成功 repeat roll 也不產生未知額外 bite。

輸出是 referenceOnly trace；各列保存 exact ID、level、來源、輸入數值及結果；count、control、modifier、damage、eligibility 分類。受限場景（PvP／公會戰／主戰場／世界王）保持 unknown。無自動傷害總和、凍結木樁 V2、角色庫存、GS 或歷史寫入。
