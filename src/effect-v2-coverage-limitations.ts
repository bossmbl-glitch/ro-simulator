/** Display-only evidence for the frozen V2 model. This module never changes a
 * scene, registry, calculation, history, or current-version selection.
 * Strings describe actual code paths, not asserted live-game correctness. */
import type {DummyEffect} from './dummy-v2-engine.ts';
import {cardAbilities} from './card-combat-score.ts';
import {HERO_BASE_CARD,cardAbilityText} from './card-abilities.ts';
import descriptions from './data/hans-mvp-descriptions.json' with {type:'json'};
import expansion from './data/hans-card-sets.json' with {type:'json'};
import parameterAudit from './data/hans-20261229-v1-card-params.json' with {type:'json'};

export type V2CoverageSeverity='source-gap'|'partial-model'|'scenario-assumption';
export type V2CoverageFinding=Readonly<{
 id:number;severity:V2CoverageSeverity;
 /** Actual V2 code behavior; not a prescription for a new engine. */
 modeled:string;
 /** Precisely what the model cannot establish or does differently from the description. */
 limits:readonly string[];
 missingInputs:readonly string[];
 /** Difference from newer=false to newer=true excluding common signature/direct-input changes. */
 branches:string;
 branchChanges:boolean;
 source:'expansion'|'project-template';
}>;
const same='此卡自身無 newer 分支；仍可能因招牌、基礎命中、其他卡或套裝交互而使兩模式數值不同。';
const item=(id:number,severity:V2CoverageSeverity,modeled:string,limits:readonly string[],missingInputs:readonly string[],branches=same,source:V2CoverageFinding['source']='project-template'):V2CoverageFinding=>
 Object.freeze({id,severity,modeled,limits:Object.freeze([...limits]),missingInputs:Object.freeze([...missingInputs]),branches,branchChanges:branches!==same,source});
export const V2_SHARED_MODEL_LIMITATIONS=Object.freeze([
 '凍結 V2 為迴旋斬單技能參考場景（raid/expedition），不是全部職業、遊戲實測或正式技能結算。兩分支使用同一場景、同一登錄參數；newer=false/true 只表示模型分支，不代表已驗證的兩個遊戲歷史版本。',
 '靜態目標：主目標在中心，其餘位於固定半徑圓周；只提供主目標是否頭目、固定主目標 HP%、固定玩家 HP%、最大HP、原始裝備／卡片閃避與規律受擊。缺精確位置、移動、菁英、不死系、其他目標 HP、死亡、攻擊者、技能型別與閃避事件。',
 '每波依固定 gap 產生一次施法及 targetsHit 次直接命中；暴擊為確定性的 carry 比例分配（機率 clamped 0–100%），暴擊加成用 rawCrit（0–2000%上限）。不是實際 RNG、命中間隔、暴擊或技能冷卻回放。',
 '「平均單次傷害」為首次 hit 後 0.97×舊值＋0.03×新 hit 的指數平滑；近3秒DPS只累計直接命中（含條件增傷及伏擊後 hit）。不等於實戰平均/全技能/全部特效DPS。',
 '同類特效只取一項：英雄優先於普通，同類同英雄旗標取最高登錄階；這是程式選擇而非遊戲疊卡規則。英雄精確參數、普通/英雄互斥、同名不同版本、副本階級、重複卡效果是否可疊均未實測。',
 '條件增傷按程式順序逐項乘入，生成後不再回饋直接命中計數或引發新暴擊/死亡；真實疊加乘區、效果傷害能否再觸發、套裝優先、動態HP與技能來源均未核。顯示來源分組不代表因果/各來源可安全相加到實戰。',
 '多數定時器從已登錄間隔開始，冷卻模型常以時間0可用；不具實際前置狀態、首次相位、戰鬥結束/換目標/控制/死亡對計時器的影響。',
 'PVP、公會戰、主戰場、世界王特有減半、禁用、暴擊與套裝限制未由通用 V2 raid/expedition 場景提供完整輸入；不得把這些輸出當受限場景數據。傭兵來源/限制亦未完整接入。',
 '現行 V2 每一項均是部分模型，未建模條件不是 0 傷害的證據。本表只說明程式與現有圖鑑，不改凍結模型、歷史、正式規則或使用者配裝。'
] as const);

export const V2_COVERAGE_LIMITATIONS:Readonly<Record<DummyEffect,V2CoverageFinding>>=Object.freeze({
 ambush:item(4678,'partial-model','距上次伏擊與最後有效受傷滿 still 後，放大單一直接 hit 並向鄰近其他目標濺射；開場沒有歷史時直接可觸發。',
 ['文案是「沒受到傷害」，不是站立不動；實際零傷害、護盾完全吸收、閃避、反射免傷、開場就緒與多目標同波處理仍未核。'],
 ['真實先前受傷時間與傷害是否有效','初始伏擊狀態','單次技能/命中與濺射目標'],same,'expansion'),
 ifrit:item(4430,'partial-model','每次直接暴擊以觸發 hit×pct（有火柱卡時取 setSoul）附加6次0.5秒燃燒；將剩餘量加上新燃燒並重新分到6 ticks，沿用先前next。',
 ['燃燒總時間、刷新/逐來源疊加、是否共同改寫時點、火柱和伊夫利特的套裝啟用與基礎乘區未實測；受限模式暴擊加成未接。'],
 ['每次真實暴擊/目標狀態','實際燃燒時間軸與舊燃燒餘額','正式套裝啟用/場景規則'],
 'newer=true 加上 ×(1+rawCrit×xK)，false 無此項；兩分支都有相同燃燒合併/刷新方式，並非已驗證新舊服規則。'),
 firework:item(4997,'partial-model','每次直接暴擊以指定距離的最近鄰鏈彈跳；分 bounce/solo 兩個冷卻隊列，缺少鄰居時新版按比例返回主目標，無其他敵人時新版單獨隊列。',
 ['2秒暫存計時起點、同時命中、併發溢出上限/重置、距離鏈和不足鄰居比例是模型實作；實際敵人選取、生存、受限模式減半/世界王禁用均未核。'],
 ['實際連鎖路徑與活目標','各冷卻真實觸發與剩餘佇列','受限模式','同波多暴擊順序'],
 'newer=true 才套 rawCrit×xK、兩秒冷卻併入、缺目標打回和單獨隊列；false 仍有基本彈跳/CD。'),
 stomp:item(4462,'source-gap','全局直接命中數每 n，取平滑平均傷害×mult×(1+hpBonus×hpMul) 打擊命中目標周圍。',
 ['圖鑑限定「主攻擊命中」；模型把全部直接 hit 當計數，無獨立主攻擊事件；非頭目減速與受限模式傷害減半未報告。'],
 ['主攻擊／副攻擊事件分類','真正 HP 加成及平均傷害','實際目標位置與減速/場景規則']),
 volley:item(4675,'source-gap','全局每 n 直接 hit，從該目標連至固定 bounce 上限，取平滑平均傷害×mult×暴擊期望項。',
 ['圖鑑擊殺增加彈跳 killAdd/maxB：現行未接死亡事件，永遠用初始 bounce；暴擊率加成不是該次命中實際暴擊；實際鏈路及再觸發未核。'],
 ['明示每跳擊殺與存活狀態','連鎖選取/增跳規則','實際暴擊與傷害基礎'],
 'newer=true 取 1+rawCrit×xK 與舊暴擊期望公式的較大值；false 只用 clamp 後暴率×爆傷；兩者皆缺擊殺加跳。','expansion'),
 scythe:item(4147,'partial-model','暴擊以 hit×pct 打周圍其他目標，主目標可按缺目標比例獲得打回傷害。',
 ['副目標位置、生存、真實暴擊 RNG、打回與重複卡乘區未核；受限模式減半/世界王無新增加成未接。'],
 ['真實暴擊與鄰近活目標','反饋觸發及場景限制'],
 'newer=true 增加 ×(1+rawCrit×xK) 與 solo 缺鄰居打回；false 只有其他目標濺射。'),
 pharaoh:item(4148,'scenario-assumption','每一目標直接命中疊一層，secs 內刷新；stacks 到達清零且於目標半徑內以 hit×mult 引爆。',
 ['先前詛咒層數/時間、同波觸發順序、實際引爆中心、死亡/免疫及其他效果能否疊層未核；英雄不代表自動確認優先。'],
 ['目標初始層數及活性/狀態','詛咒真正失效、引爆與命中資格']),
 thunder:item(4238,'scenario-assumption','同一目標每 n 直接 hit 清零，從該目標及最近鄰連鎖至 bounce，配送 hit×pct。',
 ['實際起跳、範圍/目標優先、最大目標是否含原始命中、死亡與重新鎖定、次級命中回饋未實測。'],
 ['實際連鎖目標與每段距離','每目標有效計數/重置及傷害基礎']),
 earthquake:item(4352,'partial-model','全局直接命中計數每 n，命中目標周圍取平滑平均傷害×mult×(1+hpBonus×hpMul)。',
 ['範圍中心/平均傷害、是否包含次級命中、英雄優先與 HP 加成乘區未實測；受限場景傷害減半未接。'],
 ['有效命中計數','實際平均傷害、HP加成與範圍','受限模式'],same,'expansion'),
 colossus:item(4679,'partial-model','全局直接命中計數每 n，命中目標周圍取平滑平均傷害×mult×(1+hpBonus×hpMul)。',
 ['範圍中心/有效 hit、實際HP加成、共存震地/踐踏與受限場景減半未核，不代表其可疊。'],
 ['真實計數、平均傷害、HP加成','受限模式及交互順序'],same,'expansion'),
 burrow:item(4121,'scenario-assumption','全局 hit 次數達 n 且 cooldown ready 時清零，從中心按命中目標方向作 len×w 的直線矩形，對投影滿足者配送 hit×mult。',
 ['起點以靜態中心且 target=0 角度為程式方向；遊戲朝向、寬度語意、有效命中/冷卻中計數保留與英雄優先未核。'],
 ['實際玩家位置、朝向、目標路徑','真實冷卻與計數回饋']),
 areaBurn:item(4330,'source-gap','每目標所有直接 hit 到達該目標 CD 後加入3秒燃燒，與其他燃燒共用6 ticks 佇列。',
 ['圖鑑只限範圍技能且不適用傭兵，場景沒有 AoE/單體或傭兵事件旗標；所有直接 hit 都通過資格；持續傷害併入共用燃燒是否正確未核。'],
 ['AoE/單體技能來源、傭兵旗標','實際持續傷害及每目標冷卻時間']),
 pillar:item(4487,'source-gap','每次直接暴擊（不檢查範圍技能）冷卻可用時對半徑所有目標追加火柱與燃燒；有伊夫利特即取 setPct。',
 ['圖鑑限定「範圍技能暴擊」且排除傭兵；模型無獨立AoE事件旗標。共用燃燒刷新與套裝、冷卻併發、受限模式未實測。'],
 ['AoE技能/傭兵旗標及實際暴擊','真正套裝啟用','火柱燃燒各來源時間軸、模式規則'],
 'newer=true 加 rawCrit×xK 並把2秒內冷卻暴擊按 ov 併回；false 無此兩項。兩者均無AoE資格檢查。'),
 phantom:item(4359,'partial-model','從 every 起固定生成分身，時間為 secs×(1+min(rawGearCardFlee/100,fleeMax)×fleeK)；視窗內所有直接 hit 另傷同目標。',
 ['原始閃避讀值/時間加成乘區、分身生成初相位、重疊與被控/死亡、英雄優先、受限場景聯動減半未核。'],
 ['實際分身生成/消失與原始閃避','命中資格及聯動場景']),
 energyLink:item(4374,'source-gap','固定選中心範圍內距離最近 n 隻，every 起開啟 secs 視窗，每次命中連結一隻時，其他被連結者以 hit×pct 受傷，使用單全局 CD。',
 ['圖鑑明示頭目及菁英優先；模型只有 primaryBoss 旗標且按距離排序（完全無菁英/王優先邏輯），名單不可定論。動態選取、分身/多擊冷卻粒度與英雄優先未核。'],
 ['每目標普通/菁英/頭目類別與位置','每波實際連結名單、活性及冷卻範圍']),
 meteor:item(4168,'scenario-assumption','在固定點位中選擇範圍內覆蓋最多目標的中心，every 起每次給同一組目標平均傷害×mult。',
 ['目標移動、真正密集中心、選點平手、施放初相位、死亡及實際平均傷害未核。'],
 ['動態目標座標、活性與選點規則','真實計時/平均傷害']),
 bomb:item(4243,'source-gap','與隕石相同方式選擇固定最密集組；every 以平均傷害×mult 算炸彈。',
 ['圖鑑同時回復最大HP heal；現行沒有治療事件或玩家HP變動，此傷害只涵蓋炸彈分支。中心、時間相位和存活亦未核。'],
 ['動態目標與平均傷害','實際玩家HP、治療及溢補/上限事件']),
 sun:item(4236,'scenario-assumption','固定點位中選範圍內最密集組，every 起定時光柱，乘平滑平均傷害×mult。',
 ['圖鑑中心為敵人最密集處，模型不重選動態目標；平手、首相位、實際平均傷害、英雄排序未核。'],
 ['動態目標座標、活性、選點優先','真實平均傷害、定時初相位']),
 servant:item(4488,'partial-model','every 增一個亡魂至 max（有4399即 setMax），每 rate 向固定鄰近名單按亡魂索引分配一隻目標。',
 ['圖鑑是最近敵人且優先不同隻，模型靜態分配；實際亡魂位置、死亡/持續時間、重新選目標、套裝啟用與互斥未核。'],
 ['每個亡魂位置/活性與當次目標','召喚時間相位、真正套裝啟用']),
 overload:item(4365,'source-gap','每次固定技能波 cast 疊層、secs 刷新；達 stacks 清空後範圍給平均傷害×mult；未滿層按per增傷每次直接 hit。',
 ['圖鑑只施放技能且排除傭兵；模型每波都算一次cast，無實際技能冷卻/技能選擇、魔弓獵鷹提供額外魔力層（4367）路徑。達門檻前後哪一擊享受增傷未核。'],
 ['真實施法事件與來源','魔力層級、清空時序','4367套裝與傭兵限制']),
 burningKnight:item(4276,'source-gap','目標有共用燃燒時追加 hit×burn，燃燒 tick 倍率取場景 burnMultiplier 與暴擊期望項的較大值。',
 ['圖鑑燃燒可暴擊；模型不為每次燃燒 tick 產生獨立暴擊狀態，場景 burnCrit/固定倍率與期望最大值不代表實際結算。燃燒來源、傭兵排除與額外對燃燒增傷交互未核。'],
 ['實際燃燒 tick 暴擊事件、來源與資格','暴擊倍率/股數及傭兵模式']),
 samurai:item(4263,'scenario-assumption','依固定玩家HP百分比，每損失10%階梯增加 per，限制 max，按條件順序追加直接傷害。',
 ['無動態HP損失、治療、護盾、實際最大HP變動，固定場景不是全程血線。疊卡/增傷乘區未實測。'],
 ['逐事件玩家HP與最大HP','增傷乘區與疊卡證據']),
 highHp:item(4456,'partial-model','固定玩家HP高於 hp 門檻時，直接命中附加 dmg；模擬受傷先按 red 縮小傷害。',
 ['HP不因受擊/傷害減免/治療更新；僅受擊內部減傷算式，非全程生存或實際HP；觸發前後護盾與紅利乘區未核。'],
 ['真實HP時序、受傷與治療/護盾','減傷/增傷乘區']),
 lowHp:item(4441,'scenario-assumption','固定玩家HP<40% 時，追加低血傷害 low。',
 ['無HP動態、門檻穿越、治療、實際增傷乘區；圖鑑不適用傭兵，來源未單獨識別。'],
 ['逐事件HP、來源與增傷乘區']),
 demonBlood:item(4989,'source-gap','固定玩家HP低於 hp 時追加 dmg。',
 ['圖鑑命中回血 heal（間隔cd）未建模；沒有實際HP變化、回血影響增傷、魔王之軀聯動與英雄優先證據。'],
 ['玩家動態HP/命中治療與CD','套裝聯動與英雄優先']),
 execute:item(4985,'source-gap','僅主目標固定 HP 低於 hp 時進行低血增傷；主目標頭目用 boss 倍數，其餘用 mult。',
 ['這是4985低血倍率，不是4357即死斬殺。非主目標HP不存在、無實時傷害或死亡；固定HP不能代表低血實際觸發率。'],
 ['每個目標HP、最大HP及頭目類型','命中前/後HP及死亡事件']),
 curse:item(4601,'source-gap','僅主目標且 primaryBoss=true 時疊 curse，secs 刷新、max 封頂；前一疊層在後續 hit 增傷。',
 ['圖鑑命中「頭目或不死系」；模型完全沒有不死系旗標且只主目標頭目。當次疊層是否同擊生效、刷新/重置與目標轉換未核。'],
 ['所有目標類型（頭目/不死系）','實際層數、標記期限與觸發順序']),
 frostBite:item(4992,'partial-model','每目標疊霜咬、max 封頂並刷新至 secs；滿層且CD可用時重置原目標、對他人擴散傷害/疊層；有冬至即選 setR。',
 ['已存在霜咬、滿層冷卻中的疊加/刷新/重置、套裝正式生效、目標死亡與擴散優先、特殊疊加未核。'],
 ['真實霜咬初始層/冷卻時間','擴散鄰居與活性','實際套裝啟用']),
 solstice:item(4993,'partial-model','按 elapsed progress 每 every 增傷至 cap，有霜咬即採 setPer/setMax；暴擊冰暴依冷卻、強度、其他目標與缺目標比例試算。',
 ['初始晝長層數/跨場消失與實際加成、PVP/世界王上限/新增加成規則未接；冰暴與近2秒併發、套裝與疊加乘區未核。'],
 ['真正晝長進度、初相位、現行套裝','實際暴擊、鄰近活目標及受限場景'],
 'newer=true 依 f0/rampN 給未滿晝長強度、rawCrit×xK、冷卻暫存及缺目標打回；false 只在滿cap時放冰暴、無新增項。'),
 nightmare:item(4485,'source-gap','只在 primaryBoss=true 時以 every 啟動主目標標記視窗；固定目標增傷，暴擊標記主目標時向鄰近者擴散，有4407即 setSecs/setDmg。',
 ['圖鑑標記附近「頭目或菁英」；模型沒有菁英且只主目標，未模擬標記候選/優先/多目標落點。套裝、實際併發、受限場景與未標記目標的資格未核。'],
 ['每個目標王/菁英/普通與選取距離','真實標記狀態、冷卻及套裝啟用','場景限制'],
 'newer=true 才 rawCrit×xK、ov 併發與缺目標打回；false 僅基礎標記擴散。'),
 retribution:item(4386,'partial-model','規律 hurt timer 累計 received，每 n 次以平均傷害×mult 打中心半徑；反射免傷時提前 return 不計。',
 ['每次真實受擊、被盾擋/免傷/閃避/反射時是否計入、傷害來源、範圍中心和平均傷害未核。'],
 ['真實受擊類型/次數、反射與護盾優先','攻擊者與範圍目標']),
 reflect:item(4128,'source-gap','規律受傷時若 CD 可用，對主目標反射原 hurt amount×refl 並跳過後續傷害觸發處理。',
 ['圖鑑反射給「該攻擊者」；模型固定主目標，無每事件攻擊者 ID。免傷是否消耗/計次與盾、其他反擊順序未知，無實際HP狀態。'],
 ['每次攻擊者ID與造成的傷害','實際免傷事件、CD phase及交互順序']),
 guardReflect:item(4673,'source-gap','hurt timer 先處理高血減傷及現有模擬盾，再以反射前值乘 refl；另加最大HP×shield；套一個全局 CD 並反射主目標。',
 ['圖鑑為「同一個攻擊者每cd秒一次」且盾完全擋下算受擊；模型無攻擊者ID，不可能正確每攻擊者冷卻，固定主目標、共用盾累加、到期/覆蓋/受擊順序未核。'],
 ['每次攻擊者ID與個別冷卻','實際盾餘量/期限/HP、減免前後傷害'],same,'expansion'),
 tentacle:item(4534,'source-gap','規律受擊時以確定性 chance carry 累積，CD可用滿一次才對中心半徑以平均傷害×mult 反擊。',
 ['圖鑑為機率反擊且非頭目暈眩；模型不是實際 RNG、無控制報告；攻擊者、位置、首相位及護盾免傷計次未核。'],
 ['實際受擊/roll、CD phase及活目標','控制狀態與來源']),
 avatar:item(4990,'source-gap','規律受傷（damage>0 或原傷害為0）且 gap可用才疊化身，滿層清零，從主目標連鎖平均傷害×mult。',
 ['圖鑑是「受到傷害或閃避」；模型沒有獨立閃避事件、引擎的入傷0支線不等於閃避（現行capture也拒絕零傷受擊輸入），亦缺S6化身層速+50%。最近起跳、實際目標順序與英雄優先未核。'],
 ['實際有效受傷與閃避事件、每次傷害/間隔','真正S6啟用與計數、連鎖候選']),
 sandWolves:item(4677,'partial-model','每 every 召一隻至 maxN，根據 bite 固定打主目標，舊用平均傷害×mult，新用近3秒直擊DPS×bite×dK×暴擊加成。',
 ['真實近3秒DPS是否包括全部特效/DoT/召喚傷害、實際咬擊動態目標與召喚存活/首次phase不明。模型只累計直接 hit 後增傷及伏擊、未計全部DPS。'],
 ['真實3秒傷害事件來源及時間','召喚個體與實際目標/咬擊時點'],
 'newer=true 使用最近3秒直接hit DPS×bite×dK×(1+rawCrit×xK)；false 用平滑平均hit×mult。來源公式適用Jerry尚未驗證。','expansion'),
 beastPack:item(4689,'source-gap','every 起連續召喚至maxN、每 bite 對主目標以平均傷害×mult。',
 ['圖鑑召喚代價最大HP cHp，傭兵承擔由主人；模型未動態扣最大HP，沒有傭兵歸屬、召喚存活、死亡/目標切換。'],
 ['真實召喚數/目標與個體時間','最大HP代價與傭兵歸屬、後續HP乘區'],same,'expansion'),
 hatch:item(4682,'source-gap','非提前return的規律hurt計次；舊立即爆多個固定鄰近敵人，新以 pending hatch、cd及antPerSec排隊，固定目標周圍vMax最多，使用近3秒直接DPS與HP增幅。',
 ['圖鑑被命中/盾擋/閃避皆算，本模型無閃避獨立事件、反射提前return被跳過；固定半徑6初選、工蟻碰到敵人自爆和路徑、近3秒DPS來源、隊列滿與受限模式減半未核；false舊式爆炸也不套vMax上限。'],
 ['真實攻擊/盾擋/閃避類型','孵化/工蟻位置、碰觸/爆炸時點及敵人','真實近3秒DPS與場景規則'],
 'newer=true 改用 pending/冷卻/CD/每秒爆炸限制及近期DPS×secs×(1+hpBonus×hpK)，false 舊式立即以平均傷害×mult×HP倍率爆炸。','expansion'),
 frozenDebt:item(4691,'source-gap','每 every 對中心半徑內非主頭目標記 secs；視窗累計直接 hit，定時到期以 accumulated damage×pct。',
 ['圖鑑為凍結非頭目期間傷害，模型無實際凍結、控場抗性與其他目標頭目類型，只計直接 hit 非所有傷害。單目標共用可變 debt 會在重疊視窗重置；現行登錄 every=25s/secs=2s，因此基準自身定時不重疊，調整場景/規則後是否可能未知；受限場景不凍結未接。'],
 ['各目標類型與凍結實際起止/抗性','期間所有傷害事件來源','重疊債務分配/特定模式'],same,'expansion')
});

/** Exact registry identity/rank, no fallback to base hero values.
 * Optional helper for preview UI evidence; no scene/history input. */
export function v2CoverageEvidence(registrationId:number,level:number){
 if(!Number.isSafeInteger(registrationId)||registrationId<=0||!Number.isInteger(level)||level<1||level>22)return undefined;
 const canonicalId=HERO_BASE_CARD[registrationId]??registrationId;
 const entry=(Object.entries(V2_COVERAGE_LIMITATIONS) as [DummyEffect,V2CoverageFinding][]).find(([,v])=>v.id===canonicalId);
 const params=cardAbilities[registrationId]?.levels[level-1],description=cardAbilityText(registrationId,level);
 if(!entry||!params||!Object.values(params).every(Number.isFinite)||!description)return undefined;
 const [effect,finding]=entry;
 const source=finding.source==='expansion'?{descriptionVersion:expansion.version,descriptionSourceSha:'82ee032e87dc72c597f3dd1a362a559803fbb5fa12e4e63b039bc2028447c39f',descriptionSource:'local audited hans-card-sets.json'}:
 {descriptionVersion:'project registry description template',descriptionSourceSha:'9dc61193bcbe165c3f0ba989dc184dd9fa80ddc3d421087d47d2dd042838ff71',descriptionSource:'local card-abilities.ts'};
 return Object.freeze({effect,finding,registrationId,canonicalId,level,hero:registrationId!==canonicalId,description,params:Object.freeze({...params}),
  provenance:Object.freeze({...source,registeredDisplayVersion:descriptions.version,registeredDisplaySourceSha:descriptions.soulSha256,numericReference:parameterAudit.baselineSha256,runtimeVerified:false as const})});
}

/** Corrections identified from source descriptions. These are a future model
 * contract backlog, not a patch to frozen V2. "Provided by scene" means the
 * necessary operand exists; even then change requires a new model identity. */
export const V2_SOURCE_READY_CANDIDATES=Object.freeze([
 {effects:['energyLink','nightmare','curse'] as const,requiresNewOperands:true,reason:'補所有目標類別（頭目/菁英/不死系）、座標及實際連結/標記名單。能量線必須在已符合距離的候選中依圖鑑優先選王/菁英；兩類彼此優先與平手規則仍待核。'},
 {effects:['pillar','areaBurn','stomp','overload'] as const,requiresNewOperands:true,reason:'AoE/主攻擊/施法/傭兵來源資格應明示。僅迴旋斬靜態模型不等於可推其他技能與觸發；不以未核預設布林值修改歷史。'},
 {effects:['volley','avatar','hatch','reflect','guardReflect','retribution'] as const,requiresNewOperands:true,reason:'輸入真實擊殺、閃避、被盾擋、有效受擊與攻擊者ID；每位攻擊者獨立CD、不靠固定時間或主目標代替。'},
 {effects:['bomb','demonBlood','beastPack','samurai','highHp','lowHp','execute'] as const,requiresNewOperands:true,reason:'加入逐事件HP、最大HP、治療、代價與每目標HP/死亡，生存與DPS仍分開。'},
 {effects:['frozenDebt'] as const,requiresNewOperands:false,reason:'若有合法重疊視窗，應獨立累計借債視窗而非共用可變物件；重疊是否實際存在、傷害範圍及凍結事件仍待核。基準25秒/2秒本身不重疊，未改凍結V2。'}
] as const);
