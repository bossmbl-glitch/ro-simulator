# Repeated explicit-event UI — RC7 candidate (e18d3d7)

This document retains the historical batches below. The current candidate exports 64 unique canonical repeat execution bridges (`REPEAT_REFERENCE_RUN_IDS`), each only for compatible explicit event choices. The independent reference registry has 84 executable canonical bases plus one documented-only base (300009); the latter has no numeric event replay. Repeat references are a separate axis from the 24 current-V2 automatic routes, not an additive coverage or damage total.

A new collapsed panel **明確重複事件（情境假設／不加入總 DPS）** is attached as a sibling underneath existing card-effect detail entries. Existing 84 executable V3 reference entrances and one documented-only entry, V2 evidence and event/trace panels are not modified. The user may select a precise card version and configure one assumed event, an explicit count and interval, or an explicit interval until the selected scenario's end. First event time, duration, mode and actor are deliberate choices; conditional inputs left blank are not replaced with defaults.

## Actual standalone repeat handlers

The first candidate supports five exact canonical cards, including existing hero registrations when applicable:

| Card | Repeat input | Actual reference handler output |
|---|---|---|
| 4144 重生之怒 | Explicit revival times; optional average hit and explicit single radius candidate | First revival only, immunity and reference damage if basis/target supplied. |
| 4145 蠅王之觸 | Paired explicit ready timer + cast schedule (explicit delay and skill ID), or individual ready/cast series | Existing core next-cast cooldown rows, exact readiness order and requested/clamped cooldown. |
| 4357 斬殺 | Repeated explicitly defined hit/target HP check, or separate confirmed-scenario execute-kill series | Threshold eligibility only for hits; explicit execute kill produces stack modifiers. Does not convert candidate threshold to kills. |
| 4403 超頻 | Explicit kill kind/source and optional exact remaining cooldown by skill | Existing core cooldown requested/clamped reference amounts, cap/unknown behavior. |
| 4131 九命 | Explicit repeated skill casts, count eligibility and skill-double legality | Existing cast handler exact counter and ninth-cast guarantee when confirmed. No generated cast or damage. |

Other card/event combinations can show the generic scenario projection preview only and are clearly marked **僅投影預覽（未執行處理器）**. Their existing single-event entrances remain available. A V2-only/documented-only card has no standalone repeated reference handler. Missing required context omits the corresponding projected event rather than assuming it; eligible/unknown/excluded are displayed distinctly. No new card effect is claimed complete because the builder can schedule an event.

## Scope and boundaries

The UI is single selected card/version isolated reference only, not current equipped aggregation, set or role mutation. It calls the pure `buildExplicitReferenceScenario` then `projectExplicitScenarioForEffect`, and only dispatches the five verified handler paths using the selected exact registration/level. It does not read an automatic V2 ledger, rewrite any save, change V2 snapshots, infer actual behavior, or sum new reference rows into DPS. The same explicitly entered HP/cooldown/skill inputs repeat per scenario occurrence; no inferred HP evolution/cooldown progression. A repeated kill with blank target ID creates distinct *synthetic* scenario target identifiers, not actual monsters or inferred death. The timeline and omission reasons are inspectable; output is bounded for rendering but no hidden extra event is generated.

## Files and verification

- `src/EffectV3RepeatScenarioPanel.tsx` — independent collapsed UI.
- `src/effect-v3-repeat-scenario-ui.ts` — pure UI bridge and dispatcher.
- `src/DummyEffectCatalog.tsx` — only import and sibling insertion.
- `tests/effect-v3-repeat-scenario-ui.test.mjs` — actual handlers exercised through builder/project; no user data.
- `scripts/jerry-v1-v3-repeat-scenario-smoke.mjs` — tests at 390/1280, five handlers, generic preview, no actual save mutation, no page errors/overflow, original entrance retained.

Verification commands: `npm run typecheck`, `npm test`, public-mode build and `node scripts/verify-public-dist.mjs`. Browser requires actual Chromium via `CHROME_PATH`. This independent worktree is not a publication.

### 第二批（RC3 ee17ced 後，14 個相容重複事件入口）
既有 5 個入口保持。新增 9 張可透過明確時序呼叫既有 V3 處理器；仍採單卡精確版本、場景假設、非 V2 戰報。其他卡/不相容事件仍只有投影預覽。

|卡 ID|可用明確重複事件|必要條件及保留未知|
|---|---|---|
|4988|受擊|從情境開始之免疫窗口，僅窗口內參考；不假設窗口外結果。|
|4363|受傷|確認正 HP 損失、時間、效果前來傷（可選）才有受傷啟動/減傷估值；不自動生成治療 tick。|
|4996|受擊|明確 HP 與致死來傷，按保命冷卻判定。霜爆另需平均命中及存活目標實際假設距離。|
|4994|擊殺|擊殺來源明確，普通怪指定 roll；菁英/首領依原處理器規則，爆竹打擊需平均命中及活目標。|
|4995|定時|指定時間與分支；治療需要最大 HP，未指定分支保持未知。下一擊條件不生成主攻。|
|4305|命中|明確資格、目標、指定 roll、基準傷害及爆炸範圍活目標；未提供 roll 不生成結果。|
|4318|命中、擊殺|命中前冰凍狀態及 roll；不自動假設冰凍延續；擊殺明確已冰凍、平均命中及範圍活目標才可參考碎冰。|
|4458|命中|由零開始的情境合法命中計數至門檻，下一擊才強化；明確零護甲可算，非零護甲合成未知；後續計數不擅自重置。|
|4472|命中|震擊傷害基準由使用者獨立指定，絕非已核實戰公式；缺基準不顯示傷害，範圍控制獨立。|

輸入單一範圍候選目標可清楚重現個別命中，不聲稱範圍全部敵人或總傷害。未參照其他卡、未累加 V2。原有 84 個可執行單事件入口及 1 個文字待證入口不被取代。共享 projector 的唯一擴充為 4472 指定 card-scoped 獨立基準，無欄位即維持 undefined；事件證據仍為 scenario。所有欄位均由情境使用者明確輸入。

### 未來候選第三批（以已凍結 RC3 498c6af 為基礎，24 個相容入口）
此批不動 RC3 共享版本；保留原 14 張與 84 可執行單事件入口及 1 文字待證入口。新 10 張依下表執行既有同版本處理器。

|卡 ID|重複事件|明確情境／限制|
|---|---|---|
|4134|普攻|指定 roll、命中基準、第一個連鎖目標（實距離、存活）及 HP。面板已有吸血率不重複；不生成其餘連鎖。|
|4980|普攻|指定 roll、已學技能清單、其中明確選定技能、可選獨立技能傷害；不抽取技能或真實施法。|
|4638|雙重施放|明確技能、roll、是否由回聲引起；不知來源即不投影，回聲遞迴保留未知。|
|4137|擊殺|明確菁英／首領擊殺才有暫時倍率，不自動疊加或延長。|
|4146|擊殺|明確目標、roll、平均命中、第一個連鎖目標；不生成其餘跳躍或擊殺。|
|4991|普攻|明確已學技能與選定、roll、獨立連鎖傷害基準及第一個連鎖目標；單卡不推定配對、其他連鎖。|
|300199|定時|確認時序、明確範圍活目標；只輸出緩速、受傷倍率，首領適用不猜。|
|300272|命中|明確納入計數，獨立主目標與濺射基準、明確濺射活目標；不推定基準相同。|
|4686|施法|單卡主人冷卻代價；可給效果前冷卻算參考變動量，不生成箱子或真實回寫。|
|4688|命中／回復|明確命中納入計數、最大/目前 HP，或明確自然／移動回復及基準。輸出治療、護盾、主人回復代價；不算 DPS、不套 S8 組合。|

鏈式事件僅提供一個明確連鎖目標輸入，在未填其餘目標時不生成額外鏈。額外技能、控制、護盾、計數、主人代價均分開顯示，不加入 V2。未選技能或來源不明仍保持未知。

### 第四批未來候選（RC4 f813891 後，34 個相容入口）
原 24 卡入口保留，新增 10 卡的生存、閃避、明確傷害及擊殺參考。此批依當前同版登記，並非實測遊戲結果；RC3/RC4 本身未變。

|卡 ID|重複事件|明確輸入及保留限制|
|---|---|---|
|4143|血量檢查|明確存活 HP/最大 HP、血量檢查與冷卻就緒；顯示減傷和每秒治療率，不生成治療 tick。|
|4372|血量檢查|同上，護盾容量非實際吸收；額外單次爆發另需平均命中及明確範圍活目標。|
|4197|受擊|扣除競爭保護後的明確致死判定、效果前 HP/傷害及冷卻就緒；矛盾重複就緒保留未知。|
|4490|閃避|明確成功及冷卻就緒；充能及倍率窗口分開，未消耗舊充能時後續狀態未知，不自動生成狐火命中。|
|4983|閃避|明確成功、冷卻就緒、最大 HP 與可選回復前 HP；不自動更改血量。|
|4510|閃避|成功、資格與冷卻明確；移速窗口及後續未消耗充能未知，不生成下一擊。|
|4516|閃避|成功、資格、冷卻、roll、獨立香蕉雨基準及範圍活目標；單卡不套組合，不把假設基準當成真實公式。|
|4525|受傷|明確受傷及資格、冷卻、roll、非首領活目標距離；只有控制，不生成傷害。|
|4672|閃避|明確成功、資格、冷卻；替身窗口參考，不生成爆炸、替身攻擊或命中。|
|4607|擊殺|明確擊殺來源、獨立屍爆基準及範圍活目標；回復另需最大 HP 與可選回復前 HP；遞迴擊殺仍未知。|

明確重複場景的普通模式生存/閃避處理器不將未核對競技模式替代成普通。香蕉雨和屍爆的基準獨立手填，非 D​​PS 來源。未知結果不填零，不累加歷史或回寫角色。其他卡/未支援事件仍僅提供投影預覽。

### 第五批未來候選（RC4 d537d51 後，44 個相容入口）
原 34 卡保留，新增 10 個明確事件選項。生成/變身/狀態只作條件參考；沒有實際召喚、拾取、攻擊、到期、倒下或全場 DPS。

|卡 ID|事件|明確情境／限制|
|---|---|---|
|4376|擊殺|明示菁英/首領擊殺，僅祭品生成機會；不生成或拾取。|
|4669、4681|擊殺|明示獨立擊殺來源與 roll；僅熔岩或螞蟻生成機會，未知遞迴來源/容量保留未知，不生成攻擊。|
|4684|擊殺|明示不同目標實例、計數（可指定每次相同前計數作獨立假設）；達門檻只記變身機會，不自動變身或推定後續計數。|
|4683|受擊|明確命中、攻擊者、獨立反傷基準；主人受傷代價非減傷，不套 S8。|
|300244|移動|明示陷阱已觸發、目標/種類、獨立 DPS 基準和顯示式移速操作數；只顯示來源四捨五入比率。|
|300249|受傷|明示受傷、選定不超過5目標、獨立 DPS 基準和顯示式 HP 操作數；每目標或總量分配未核，只顯示公式比率。|
|27328|定時|明示窗口及時序、倍率與尋寶參考；不生成後續命中/濺射。|
|27308|致死|明示致死、效果選擇、共用剩餘冷卻、作用前 HP/傷害；與4996的優先順序不猜。|
|4692|致死|明示致死、資格、冷卻就緒與相容的 HP/傷害；僅不死窗口、吸血率及門檻，未生成治療或到期結果。|

全部運算仍是單卡情境隔離且不與 V2/DPS/歷史互相累加。原先 84 可執行單事件入口及 1 文字待證入口及不相容事件的 generic projection 不受影響。明確共享冷卻及保護選擇是各自獨立欄位，未由其他任何冷卻/資格字段代替。

### 第六批未來候選（RC5 aba680d 後，54 個相容入口）
沿用原 44 卡，新增 10 卡明示事件。每一列為獨立情境，未改已凍結版本。不新增定時自動觸發、戰報或 DPS。

|ID|事件|限制|
|---|---|---|
|4123|明示成對移動＋命中，或單純移動|各次移動與命中由使用者明確安排；正延遲、就緒/資格及主命中基準明示，濺射獨立基準和活目標另填；重疊蓄力仍未知。|
|4399|明確命中|明示已命中與命中來源、目標實例，只標記、不自動擊殺/生成連鎖。|
|4685|明確擊殺|明示普通擊殺來源及 roll，僅僕從生成機會，不生成實體或攻擊。|
|4687|明確移動或站定|手填每次明確距離，僅腳印生成機會；站定的主人代價單獨判定，傭兵亦須明確主人代價。|
|27304|明確目標先前命中|鑰匙關閉、存活目標、獨立顯示 DPS 基準與穿透比率操作數，來源文字四捨五入的參考比率。|
|27310|明確定時|鑰匙關閉、存活範圍目標、獨立基準及 HP/最大 HP；不生成光束或實戰傷害。|
|27329|明確機會時刻|鑰匙關閉、明確最近存活目標、獨立基準與急速操作數；未知實際頻率，不轉 tick。|
|4354|明確閃避|成功、資格、就緒及不重疊窗口；同步窗口不生成複製或後續攻擊。|
|4690|明確受傷|確認受傷、資格、精確前計數及就緒，達門檻才參考窗口；不假設自動重置、普攻或濺射。|
|27209|明確命中或明確毒傷 tick|目標、有效毒層或命中前毒層由使用者逐次明示（重複表單每次同值），tick 另需確認與獨立傷害基準；不自動疊層、刷新、失效或生成 tick；同目標不足一秒的 tick 保留未知。|

新增 common 欄位只負責明示輸入，不從 V2 或角色面板猜值。尋寶率與其他被動不重複、顯示比率不算傷害，毒傷的基準仍非已核公式。generic fallback 測試改用尚未支援的 27298，原單事件入口保持。

### 第七批未來候選（RC6 21e9897 後，64 個相容入口）
原 54 卡不重做。新增 10 個既有處理器的命中、受傷及擊殺參考；所有超出明確條件的事件仍未知。

|ID|事件|限制|
|---|---|---|
|4367|命中|距離倍率獨立，獵鷹需明確門檻計數、平均命中、唯一明示候選的當前 HP/活狀態/距離；不比較未供應的目標。|
|4526、4582|命中|明示每次前計數、效果中心、活目標及獨立基準；4582暈眩與攻速加成分列、不算傷害或假設刷新。|
|4529|命中|明示資格、冷卻、roll、效果中心、活目標及獨立基準。|
|4592|命中|明確前計數與冷卻，達門檻只記四咬觸發機會；不自動生成咬擊、咬擊間隔、後續傷害或套裝重複。|
|4242|受傷|確認受傷與資格、明確前計數、護甲、平均命中及實際假設中心距離。|
|4407|擊殺|明確死者實例與資格、前計數、平均命中、效果中心及活目標；不自動延續或疊加暫時倍率。|
|4698|命中|明示前計數、獨立傷害基準、路徑起點及一個明示前方路徑目標；不假設穿刺順序或全範圍。|
|27298|命中|確認命中與明確前計數、護甲點數、效果前傷害作明示觸發基準；來源顯示精度限制不改。|
|27360|命中|明確命中、冷卻、roll、效果起點及單一明示活目標、確認獨立基準；不套未驗配對。|

新 area/前方路徑/基準欄位是逐次明示的情境假設，只輸出單一提供目標的參考。未填獨立基準確認不產生參考傷害，前計數不從歷史猜；未實測遊戲，不加入總DPS或存檔。generic fallback 改至尚未支援的 300148。

### 第八批未來候選（RC7 e18d3d7 後，73 個相容入口）
原 64 卡保留，新增 9 卡實際已實作處理器的明示事件。所有明示時序仍只是情境假設，不由註冊間隔自動生成實際施放、射擊、召喚或攻擊。

|卡 ID|事件|明確情境與限制|
|---|---|---|
|4392|明示炮塔射擊|明示炮塔索引（0開始）、獨立普攻基準、急速比率、最近存活目標，且明確只有這個中心目標（距爆發中心0）；不猜多目標、頻率。|
|4419|單授盾或授盾＋破盾|明示授盾時刻、最大HP；成對破盾另明示每次後事件及正時間差、平均命中與活目標；重疊/過早/無連結皆不猜。|
|4508|單生成或生成＋一次螫擊|明示每次生成、每次後事件及正時間差、存活目標與獨立基準；不生成其餘螫擊、不填生命週期外事件。|
|4591、27225|明示扇形施放|明示施放時刻、獨立基準、單一存活目標之距離與朝向夾角絕對值；不自動選敵。|
|27306|明示聖光事件|明示事件時刻、最強目標、獨立前三秒總輸出；不從戰報回推。|
|300145|明示詛咒套用|明示目標、前三秒輸出與時刻；只顯示期間預算，未明示實際支付不得轉成傷害。|
|300148|明示命中|明確前計數、範圍公式操作數與單位、鑰匙關閉、效果起點、獨立基準及單一存活目標；不推定額外目標或Key修正。|
|4674|明示命中|明確命中/資格、存活目標、獨立 roll、已確認的前魅惑清單（空清單需明選），不自動改魅惑AI/生成攻擊。|

成對事件的 ID 僅為獨立使用者情境識別。每對後事件只能連結同一序次已明示的前事件；沒有自動排程出未知事件。尚未支援的 generic fallback 改測 27125。

**其餘 11 張未接明示重複入口**（已有其他單事件／獨立參考，仍須更多操作數，不可列作已重複試算）：4457/4509 需實際有效堆疊/蜂隻數、是否新增及穩定期間、正規化統計值、獨立DPS基準與有效鑰匙狀態；4342/4676 需每次精確前能量/來源與輸入、最大HP、充滿後實際釋放/護盾及目標（已另有獨立加算入口，不可重複）；27025 需明示擊殺/roll/存活召喚數/獨立唯一召喚ID，以及逐次連結攻擊、前次攻擊時刻及基準；27125 需正HP損失、冷卻、roll、明確哪一方最大HP及實際目標；27224 需前護盾狀態、唯一盾ID、明示破盾/基準及連結；300019/300195 需明示前次機會時刻、首次相位、起點/前方選擇或唯一循環ID以及每個連結 tick 序次、首次 tick 時刻及基準；4590 需每次目標特定前標記已知狀態及適用睡眠/增傷；4001 開場追加選項本質是單次首次入場限定，不宜按固定間隔重複。這些目前保留 generic，不為湊足數量推定。

### 最後一批事件入口（RC8 22303c5 / remote f14a01ae，83 個重複入口 + 1 開場專屬）
本批不是自動觸發或實戰驗證。原 73 卡保持，其餘 10 張有各自明確可輸入的既有參考處理器；4001 只保留原單次專屬入口。每一項仍保留未知條件。

|ID|明確事件|所需操作數／限制|
|---|---|---|
|4457、4509|受傷／閃避或穩定比率窗口|逐次明示資格與成功、當前堆疊或蜂數及新增狀態、相關鑰匙是否生效。穩定窗口須明示持續長度、全程穩定、獨立 DPS 基準及正規化比率，窗口不得重疊或超出情境；未知鑰匙不當作關閉。比率不是實際傷害。|
|4342、4676|受傷|每次獨立輸入精確前能量、最大 HP、基準來源與確認；滿槽後另確認實際釋放、明示中心距離及活目標（4676 護盾量另填）；不推定能量重置、減傷或重複累加到獨立附加傷害/DPS。|
|27025|擊殺|明示擊殺、存活召喚數、roll、此情境召喚確認才產生唯一情境身份；重複間距不足已登記存活期拒絕，不能假設前召喚消失。不自動生成召喚攻擊。|
|27125|受傷|明示命中、正 HP 損失、冷卻、roll、最大 HP 基準歸屬（玩家或該唯一目標）、確認基準及活目標距離；不推定哪一方 HP。|
|27224|單受傷或明示成對授盾＋破盾|確認命中/正 HP 損失、冷卻、前護盾不存在及此情境授盾。多次授盾需成對明示破盾（獨立正延遲、逐次確認、獨立基準及明示範圍目標），不猜護盾重置或傷害。|
|300019|明示龍息機會|明示前次機會時間差、效果起點、唯一前方活目標及確認獨立基準；時序與註冊間距矛盾留未知，不生成龍息。|
|300195|明示循環或成對單一 tick|明示前次機會時間差及目前循環；僅逐次明示單一連結 tick（獨立延遲、序次、首次 tick 位於起點後時間、基準與起點/目標），不自動生成其餘 tick。|
|4590|命中|明示目標、命中/資格、目標存活、精確前標記層數/有效狀態；非首領控制與目標受傷倍率分列，不推定重置或其他攻擊/S10。|
|4001|首次入場專屬（非重複）|使用原單事件「首次進入／重連」與明確技能選擇；重複入口不提供任何事件計算，橋接亦拒絕。重連／塔續關不新增選擇，非傷害。|

84 張已有事件參考的 canonical 卡中，83 為可配置明示重複事件，4001 單次專屬；39 張既有共享 DPS 部分模型及 300009 文字／未知條件不變，合計124 canonical。這是**參考入口完整度**，不是伺服器公式、實際觸發、跨卡狀態、總 DPS 或實測驗收 100%。其他不相容事件仍只投影，未知不填零。
