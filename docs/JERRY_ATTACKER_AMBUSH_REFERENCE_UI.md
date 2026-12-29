# RC6／RC7 候選：守衛反擊／伏擊明示對照入口

原工作以 72769f2 為基準；RC7 e18d3d7 已在候選整合樹內掛載此入口，非正式站發布。傷害木樁 → 卡片特效 → 4673／4678 精確卡片版本，預設收合「明示事件對照」。版本、實插匹配與精確階級依既有 CardOption，未插則單張隔離；版本或配裝改變以及每次編輯都移除舊結果。拒絕 offset 借用、重複、受限模式與未確認隔離基礎效果，依原 core 契約。原 V2 模型/歷史/來源證據/實際共用 DPS 保留不動。

- 守衛反擊：明示受擊時間、攻擊者、實際命中、護盾全吸收或實際扣血（其他亦可選）、該攻擊者冷卻 readiness。進盾前傷害與 HP 實損均為獨立明示基準，不自動把全吸收轉為數值 0。兩假設分列、不加總、不選定反傷基準；名義護盾僅按明示最大 HP，不製造盾吸收/疊加/刷新。
- 伏擊：有效下一擊及目標，明示開場/受傷後/再就緒、ready、有效無傷害時間窗及明示秒數，獨立伏擊前本擊傷害。缺相位或 ready 不計。主擊原值、增量、結果分列，濺射保持未知，不計其他目標或 DPS。
- 進階：可提供一筆明示先前受擊；守衛入攻擊者個別 CD，可辨別同和不同攻擊者；伏擊入明示有效傷害分類，不能從盾全吸收或 HP 實損推定。恰好冷卻／無傷害門檻及同秒先後需獨立確認。局部表單最多一筆先前受擊，完整時序核心可另外供研究。無任何存檔或戰報變更。
- 接入位置：`src/DummyEffectCatalog.tsx` import `{AttackerAmbushReferencePanel} from './AttackerAmbushReferencePanel'`；`CardDetail` 中之前新增的 `<ExplicitTargetReferencePanel key={card.key+':targets'} card={card} equipped={equippedSlots}/>` 後加 `<AttackerAmbushReferencePanel key={card.key+':attacker-ambush'} card={card} equipped={equippedSlots}/>`。既有 CSS、來源證據及其他入口不變。隔離測試接點與新檔可分開套用。
- 驗收：`node --test tests/effect-attacker-ambush-reference.test.mjs`、`npm run typecheck`、public build/dist、`CHROME_PATH=... node scripts/jerry-v1-attacker-ambush-reference-smoke.mjs`。瀏覽器測試包含 390/1280、原 V2證據、兩基準和明確全吸收、扣血、同/不同攻擊者、缺冷卻、缺伏擊相位/ready、門檻、有效受傷 unknown 和矛盾、未建模濺射、清除舊結果、角色存檔不變。
