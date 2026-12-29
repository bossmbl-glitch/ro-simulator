# RC6 未來候選：守衛反擊／伏擊明示事件對照

基準 RC6 `21e98972a9eb111cb5ce2191c9d5eab67e6661a2`，tree `081d62a2074db14b9dfde5fb0a949e5246c55956`。不替換現有 V2，不納入戰報或歷史，不合計 DPS，不模擬盾、血量或下一個實際觸發。僅普通場景、精確 4673/4678 單張基礎機制。S2 超頻、S3 沙暴、S4 血脈配對/強化複寫等額外修正均在本參考之外，須明示隔離基礎效果；不因卡片或場景名自動套用。

## 來源、現況差異及未確認部分

數值來源：現有精確登錄 `cardAbilities`（`src/data/hans-20261229-v1-card-params.json` baseline SHA `af61b56281bf14056fed02d1b9766f54022ea6abc29967bb10cc2285fee23a9d`）。卡文：`src/data/hans-card-sets.json` special 逐等級原文字（SHA `82ee032e87dc72c597f3dd1a362a559803fbb5fa12e4e63b039bc2028447c39f`），經 `src/card-abilities.ts` 模板（SHA `9dc61193bcbe165c3f0ba989dc184dd9fa80ddc3d421087d47d2dd042838ff71`）取得。這是現有 HANS 登錄與卡文，不是同版 Jerry 實戰證明。

|卡片|文字與精確 Lv6 登錄|凍結 V2 實作（並非遊戲驗證）|此參考|
|---|---|---|---|
|4673 守衛反擊|受擊反彈 97.46% 傷害，得最大 HP 3.65% 護盾；同一攻擊者 0.5 秒一次；盾完全擋下仍算受擊|`dummy-v2-triggers.ts` 以間隔 timer 受擊；高血減傷後、進模擬盾之前的傷害基礎，固定對主目標反彈；全域 guardReady 且自產盾累加。|精確攻擊者獨立冷卻、明示實際受擊、明示冷卻就緒；只顯示進盾前和 HP 實損兩個獨立候選反傷，未選真正基準，僅名義盾量。不推斷盾吸收、疊加、刷新、順序。|
|4678 伏擊|2.5 秒沒受到傷害；下一擊 ×2.462（卡文顯示約 ×2.46），1.5m 內濺射 60.92%。|`dummy-v2-engine.ts` 比較距上次伏擊與 lastHurt；兩時計初始負無窮，開場可直接觸發，主擊先放大後作濺射基準。|明示有效受傷分類、無傷害時間、開場／受傷後／再就緒相位、ready、實際有效下一擊及基礎；只列主擊倍率及獨立增量，濺射留為未建模。|

## 純函式契約

`replayAttackerAmbush({schema:ATTACKER_AMBUSH_REFERENCE_SCHEMA,mode,cards,baseEffectOnlyConfirmed,events})`。

- 每張卡 slot、ID、階級獨立，普通精確 ID 才計算。同類重複或 raid offset 借值一律 unknown；模式或套裝修正未隔離也是 unknown。
- 事件有單調時間秒、唯一 ID、evidence observed/scenario；第一事件 start 0 秒。每次輸入的傷害基準均為獨立 `{amount,confirmed:true}`（明確 0 與缺值不同）。不由另一基礎倒推。
- `hurt`：明示 actualHit、attackerId、attackerReadyBefore；可以獨立確認 shieldFullyAbsorbed、beforeShield（明確先前減免後、進盾前值）、hpLoss、maxHp、effectiveHurt。盾全擋源自卡文明確仍算 4673 受擊；不直接替 4678 認定它有／無效受傷。每個攻擊者單獨檢查上一個已確認合格機會與登錄 0.5s；0.5s 恰等邊界仍需 caller 明示。前次基準缺失不等於沒有 proc 機會。明示狀態矛盾保持未知，不自行補攻擊者、盾量或冷卻。
- 守衛對照列為 eligible，不是實際傷害：進盾前基礎 × refl 與 HP 實損 × refl 分別顯示（有確認才列）；兩者不相加、不選其一。若提供正 maxHP，名義獲盾=maxHP×shield，不當作已套用或實際吸收。
- `ambush-hit`：明示 eligibleHit、targetId、phase opening/after-hurt/rearm、readyBefore、quietWindowConfirmed、quietSeconds，恰等 2.5s 可另明示 quietBoundaryConfirmed；確切同秒受擊/同波命中須另外明示 orderConfirmed。短於登錄門檻則不符；已提供有效受傷與無傷害時間衝突、區間內不知是否有效受傷均 unknown。開場相位不自動 ready；也不依上一擊推定 rearm。開場與前戰鬥區間是否計時，須由輸入明示確認，核心不重建。實際明示 eligible hit 且提供 beforeAmbush 才顯示原值、原值×mult、增量（不再加整個主擊）；若未提供只回倍率參考。半徑、濺射參數有登錄，實際濺射目標及前後傷害基礎未確認，本包完全不計濺射。
- 使用 confirmed quiet window 時，caller 已明示窗口內沒有有效受傷；若同時間存在後列受傷，只有明示先後才可區分。合成 scenario 只是可檢查條件參考，不等於 observed gameplay。

## 可辨別的實測規格（尚未執行）

1. 4673 單張、無其他盾/套裝/CD修正，固定敵人 A/B，各攻擊間隔與來源獨立記錄。A 於 t=0、B 於 .1s、A 於 .2、.5、.6s，分開測試各次首相位及邊界，明確辨識攻擊者及反擊目標。判別每攻擊者 CD 或全域 CD；不同攻擊者同時打需要逐事件順序，不用一張總傷害畫面判定。
2. 同等級同敵人同來傷，控制無盾、部分吸收、全吸收三組；記錄原傷害、先前減免後進盾前傷害、實際 HP 損失、攻擊者反彈值及盾先後。兩候選公式可對照，但不排除原始攻擊傷害或其他結算基準；另測新盾本擊是否可擋、疊加/刷新/上限/存續。盾全擋文字仍可觸發不等於反彈必定採進盾前值。
3. 4678 固定同一主攻、同敵人、無其他增傷，開場首擊在不同秒數，正有效受傷後 2.49/2.50/2.51 秒、無受傷的連續下一擊與明示再就緒，逐幀記錄命中前伏擊狀態及結果。另分盾全吸收、閃避、免傷、HP 實損；不得用 HP 不變即判定不是有效受傷。多目標同波／同秒受擊另測先後。
4. 4678 旁邊無怪、單怪、多怪且擺位記錄，區分主擊前/後基礎及實際 1.5m 濺射；本包不據 V2 的 after-hit 基礎推定遊戲。另隔離 4673 S2 超頻與 S4 配對、4678 S3/S4 的作用，證據確定再制定下一契約。

驗收：`node --test tests/effect-attacker-ambush-reference.test.mjs`（合成正反個案；非實戰），`npm run typecheck`、`git diff --check`。未修改既有引擎、UI、共享 DPS、歷史、裝備、角色存檔，無推送/部署。
