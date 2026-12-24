import {useMemo,useState} from 'react';
import cosmeticsData from './data/hans-cosmetics.json';
import update20261210 from './data/hans-20261210.json';
import v0282 from './data/hans-v0282.json';
import {REFINE_STEPS,refineMultiplier,starMultiplier} from './equipment-upgrade';

const NEW_BOSS_IDS = new Set([
  'dracula',
  'owl_baron',
  'detardeurus',
  'dark_lord',
  'lord_of_the_dead',
  'samurai_specter',
  'valkyrie_randgris',
  'ifrit',
  'memory_of_thanatos',
  'vesper',
  'kiel_d01',
  'assassin_cross_eremes',
  'high_wizard_kathryne',
]);

function ItemThumb({itemId, name}: {itemId: number; name: string}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return <span className="cosmetic-fallback" aria-hidden="true">#{itemId}</span>;
  }
  return (
    <img
      src={`https://ro.hans-webgametw.com/assets/items/${itemId}.png`}
      alt={name}
      width={28}
      height={28}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="cosmetic-icon"
    />
  );
}

export function CosmeticsGuide() {
  const [filter, setFilter] = useState<'all' | 'boss' | 'newBoss' | 'tower'>('all');
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();

  const bossRows = useMemo(
    () =>
      cosmeticsData.bossAchievements.filter(row => {
        if (filter === 'tower') return false;
        if (filter === 'newBoss' && !NEW_BOSS_IDS.has(row.monsterId)) return false;
        if (!q) return true;
        return (
          row.itemName.toLowerCase().includes(q) ||
          row.monsterName.toLowerCase().includes(q) ||
          row.monsterId.toLowerCase().includes(q) ||
          String(row.itemId).includes(q)
        );
      }),
    [filter, q],
  );

  const towerRows = useMemo(
    () =>
      cosmeticsData.towerRewards.filter(row => {
        if (filter === 'boss' || filter === 'newBoss') return false;
        if (!q) return true;
        return (
          row.itemName.toLowerCase().includes(q) ||
          String(row.itemId).includes(q) ||
          `${row.floor}層`.includes(q) ||
          String(row.floor).includes(q)
        );
      }),
    [filter, q],
  );

  const looks = update20261210.advancedThirdJob.transcendentLooks;
  const newBossCount = useMemo(
    () => cosmeticsData.bossAchievements.filter(row => NEW_BOSS_IDS.has(row.monsterId)).length,
    [],
  );

  return (
    <div className="combat-guide">
      <h2 id="cosmetics-title">外觀收藏、首領成就與無限之塔頭飾</h2>
      <p className="combat-lead">
        背包或卡普拉倉庫出現過的頭飾會永久收進帳號外觀收藏。2026-12-10 擴增第二～四章 13 隻首領 200 殺頭飾、無限之塔 800 層限定頭飾「燦爛太陽」，以及三轉進階外觀切換。
      </p>
      <dl className="combat-defenses combat-facts">
        <div>
          <dt>首領 200 殺頭飾<strong>{cosmeticsData.bossAchievements.length} 件</strong></dt>
          <dd>含 12/10 新增二～四章 {newBossCount} 件</dd>
        </div>
        <div>
          <dt>無限之塔頭飾<strong>{cosmeticsData.towerRewards.length} 件</strong></dt>
          <dd>20～1,000 層（800 層限定）</dd>
        </div>
        <div>
          <dt>進階職業外觀<strong>{looks.length} 種</strong></dt>
          <dd>三轉且轉生 {update20261210.advancedThirdJob.lookRebirthRequired} 次以上解鎖</dd>
        </div>
      </dl>

      <div className="combat-tool">
        <div className="combat-tool-controls">
          <label className="combat-field">
            搜尋頭飾／首領／樓層
            <input
              type="search"
              aria-label="搜尋外觀頭飾、首領或樓層"
              placeholder="例如：燦爛太陽、巴風特、800、5755"
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
          </label>
          <div className="combat-jump" role="group" aria-label="外觀來源篩選">
            <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
              全部（{cosmeticsData.bossAchievements.length + cosmeticsData.towerRewards.length}）
            </button>
            <button type="button" aria-pressed={filter === 'boss'} onClick={() => setFilter('boss')}>
              首領 200 殺（{cosmeticsData.bossAchievements.length}）
            </button>
            <button type="button" aria-pressed={filter === 'newBoss'} onClick={() => setFilter('newBoss')}>
              12/10 新增首領（{newBossCount}）
            </button>
            <button type="button" aria-pressed={filter === 'tower'} onClick={() => setFilter('tower')}>
              無限之塔（{cosmeticsData.towerRewards.length}）
            </button>
          </div>
        </div>

        {bossRows.length > 0 && (
          <>
            <h3>首領擊殺 {cosmeticsData.bossKillRequirement} 次成就頭飾（{bossRows.length}）</h3>
            <div className="card-upgrade-scroll" role="region" aria-label="首領成就頭飾一覽" tabIndex={0}>
              <table className="combat-table">
                <thead>
                  <tr>
                    <th scope="col">頭飾</th>
                    <th scope="col">首領（累計 {cosmeticsData.bossKillRequirement} 殺）</th>
                    <th scope="col">ID</th>
                  </tr>
                </thead>
                <tbody>
                  {bossRows.map(row => (
                    <tr key={row.monsterId}>
                      <th scope="row">
                        <span className="cosmetic-cell">
                          <ItemThumb itemId={row.itemId} name={row.itemName} />
                          <span>
                            {row.itemName}
                            {NEW_BOSS_IDS.has(row.monsterId) && <small className="cosmetic-tag">12/10 新增</small>}
                          </span>
                        </span>
                      </th>
                      <td>{row.monsterName}</td>
                      <td>#{row.itemId}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {towerRows.length > 0 && (
          <>
            <h3>無限之塔樓層頭飾（{towerRows.length}）</h3>
            <div className="card-upgrade-scroll" role="region" aria-label="無限之塔頭飾一覽" tabIndex={0}>
              <table className="combat-table">
                <thead>
                  <tr>
                    <th scope="col">樓層</th>
                    <th scope="col">頭飾</th>
                    <th scope="col">備註</th>
                  </tr>
                </thead>
                <tbody>
                  {towerRows.map(row => (
                    <tr key={row.floor}>
                      <th scope="row">第 {row.floor.toLocaleString()} 層</th>
                      <td>
                        <span className="cosmetic-cell">
                          <ItemThumb itemId={row.itemId} name={row.itemName} />
                          <span>{row.itemName}</span>
                        </span>
                      </td>
                      <td>
                        #{row.itemId}
                        {row.exclusive ? ' · 塔限定（不可交易，12/10 新增）' : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {bossRows.length === 0 && towerRows.length === 0 && (
          <p className="combat-note">找不到符合條件的外觀頭飾。</p>
        )}
      </div>

      <details className="combat-details">
        <summary>職業外觀切換與進階外觀（12/10 新增）</summary>
        <ul className="combat-key-points">
          <li><strong>同系切換</strong>：二轉與三轉角色可在角色面板「外觀」分頁切換為同系列一轉或二轉的外觀。</li>
          <li><strong>進階三轉外觀（{looks.length} 種）</strong>：三轉（含超級初心者）且轉生達 {update20261210.advancedThirdJob.lookRebirthRequired} 次以上解鎖；V0.25.0 擴增拳皇、獵靈士、影狼／朧、叛亂者、超級初心者 6 種進階外觀，並可在外觀頁花遠征勳章 800 個染色，僅改變外觀不影響能力。</li>
          <li><strong>外觀收藏規則</strong>：上／中／下頭可選裝備、隱藏或已收藏造型，並提供 3 組自訂預設組（按角色儲存）；外觀收藏本身為帳號共用。</li>
        </ul>
        <div className="bonus-list" aria-label={`${looks.length} 種進階外觀列表`}>
          {looks.map(look => (
            <span key={look.id}>{look.zh}（{look.en}）</span>
          ))}
        </div>
      </details>

      <p className="combat-note">來源：HANS 2026-12-10 客戶端靜態資料（首領成就表、無限之塔獎勵表與職業外觀表）。</p>
    </div>
  );
}

const TOWER_CURSES = [
  ['怪物潮', '生怪 +25／50／80%', '+10／20／32%'],
  ['岩石之膚', '一般怪 HP +30／60／100%', '+10／20／32%'],
  ['獠牙', '一般怪傷害 +25／50／80%', '+10／20／32%'],
  ['迅捷', '怪物移速 +10／20／30%', '+8／16／26%'],
  ['菁英怪', '3／6／10% 的怪變菁英', '+8／16／26%'],
  ['狂怒頭目', '頭目 HP 與傷害 +30／60／100%', '+8／16／26%'],
  ['沙漏', '樓層剩 15／25／35 秒時頭目暴怒（MVP 層秒數 ×2）', '+6／12／20%'],
  ['破損護甲', '受到傷害 +15／30／50%', '+8／16／26%'],
  ['屍骸', '5／10／15% 的怪死亡時爆炸', '+8／16／26%'],
  ['笨拙', '技能冷卻 +10／20／30%', '+10／20／32%'],
  ['喘不過氣', '過關回血減半／不回血／不回血且失去 10% HP', '+5／10／18%'],
  ['脆弱連擊', '連擊時限縮短 20／35／50%', '+5／10／16%'],
  ['復仇', '5／10／15% 的怪死亡時朝你射箭', '+8／16／26%'],
  ['霧', '視野 −20／35／50%', '+5／10／16%'],
] as const;

const WORLD_BOSS_RANKS = [
  ['第 1 名', '50,000', '傳說', '金'],
  ['第 2～10 名', '30,000', '傳說', '金'],
  ['第 11～50 名', '20,000', '史詩', '銀'],
  ['第 51～100 名', '10,000', '稀有', '銀'],
  ['第 101～500 名', '5,000', '優良', '銅'],
  ['第 501～1000 名', '3,000', '普通', '銅'],
  ['其他（有參加獎）', '—', '普通', '銅'],
] as const;

const WORLD_BOSS_BOXES = [
  ['卡普拉點數（必出）', '200,000', '50,000', '8,000'],
  ['神之金屬／鋁（必出）', '8～10 個', '5～6 個', '3～4 個'],
  ['鋁原石（禮包顯示「鋼鐵」）', '—', '—', '5～8 個'],
  ['濃縮神之金屬／鋁', '20%（1～5 個）', '10%（1～3 個）', '5%（1 個）'],
  ['高濃縮神之金屬／鋁', '10%（1～5 個）', '5%（1～3 個）', '2%（1 個）'],
  ['鈽鐳礦石／鈣礦石', '10%', '4%', '1%'],
  ['該世界王卡片', '15%', '6%', '2%'],
  ['限定造型（隨機進外觀收藏）', '20%', '8%', '3%'],
  ['寵物 天使波利', '3%', '1%', '0.2%'],
] as const;

const levelOf = (label: string) => Number(label.replace(/[^\d]/g, ''));

const REFINE_ROWS = [
  ['+1', '100%', '鈽岩石', '50'],
  ['+2', '100%', '鈽岩石', '50'],
  ['+3', '100%', '鈽岩石', '50'],
  ['+4', '100%', '鈽岩石', '50'],
  ['+5', '90%', '鋁原石', '1,000'],
  ['+6', '80%', '鋁原石', '1,000'],
  ['+7', '60%', '鋁原石', '1,000'],
  ['+8', '40%', '武器：神之金屬／防具：鋁', '11,600'],
  ['+9', '30%', '武器：神之金屬／防具：鋁', '11,600'],
  ['+10', '20%', '武器：神之金屬／防具：鋁', '11,600'],
] as const;

const STAR_ROWS = [
  ['★1', '100%', '濃縮神之金屬／濃縮鋁', '50'],
  ['★2', '100%', '濃縮神之金屬／濃縮鋁', '50'],
  ['★3', '100%', '濃縮神之金屬／濃縮鋁', '50'],
  ['★4', '100%', '濃縮神之金屬／濃縮鋁', '50'],
  ['★5', '90%', '濃縮神之金屬／濃縮鋁', '1,000'],
  ['★6', '80%', '高濃縮神之金屬／高濃縮鋁', '1,000'],
  ['★7', '60%', '高濃縮神之金屬／高濃縮鋁', '1,000'],
  ['★8', '40%', '高濃縮神之金屬／高濃縮鋁', '11,600'],
  ['★9', '30%', '高濃縮神之金屬／高濃縮鋁', '11,600'],
  ['★10', '20%', '高濃縮神之金屬／高濃縮鋁', '11,600'],
] as const;

const SOLO_CAVE_ROWS = [
  ['第一章一周目', '10,000', 'T3', '3', '1'],
  ['第一章二周目', '10,000', 'T4', '3', '1'],
  ['第一章三周目', '10,000', 'T5', '4', '1'],
  ['第一章四周目', '10,000', 'T6', '4', '1'],
  ['第一章五周目', '10,000', 'T7', '6', '2'],
  ['第一章六周目', '10,000', 'T8', '7', '2'],
  ['第二章一周目', '30,000', 'T6', '6', '2'],
  ['第二章二周目', '30,000', 'T7', '6', '2'],
  ['第二章三周目', '30,000', 'T8', '6', '2'],
  ['第二章四周目', '30,000', 'T8', '7', '2'],
  ['第二章五周目', '30,000', 'T8', '9', '3'],
  ['第二章六周目', '30,000', 'T8', '10', '3'],
  ['第三章一周目', '50,000', 'T8', '9', '3'],
  ['第三章二周目', '50,000', 'T8', '10', '3'],
  ['第三章三周目', '50,000', 'T8', '10', '3'],
  ['第三章四周目', '50,000', 'T8（20% T9／25% +1 件）', '12', '4'],
  ['第三章五周目', '50,000', 'T8（20% T9／25% +1 件）', '12', '4'],
  ['第三章六周目', '50,000', 'T8（10% T10／20% T9／25% +1 件）', '12', '4'],
] as const;

export function WorldBossGuide() {
  return (
    <div className="combat-guide">
      <h2 id="worldboss-title">世界王</h2>
      <p className="combat-lead">時段、排名獎勵與金／銀／銅禮包機率</p>
      <ul className="combat-key-points">
        <li><strong>時段與條件</strong>：預設台灣時間每日 20:00 降臨（19:55 開放進場），Base Lv 25 以上、非訪客可參加，無每日次數上限。限時 10 分鐘。</li>
        <li><strong>每週輪替（V0.29.0 公告）</strong>：週一、週五巴風特，週二、週六蛇王，週三安東尼奧，週四、週日失落之龍。</li>
        <li><strong>戰鬥要點</strong>：血量 70%／40%／15% 換階段，30% 時展開 10 秒無敵護盾（不扣血不算傷）；紅區預警技命中扣最大 HP 60%；倒地 15 秒復活＋2 秒無敵。</li>
        <li><strong>參加獎與擊殺獎</strong>：有命中王且活動滿 30 秒（或傷害達中位數）即得卡普拉點數 1,000＋限定頭飾 1 件＋銅禮包；王被擊倒再加 2,000 點擊殺獎。</li>
      </ul>
      <div className="card-upgrade-scroll" role="region" aria-label="世界王傷害排名獎勵" tabIndex={0}>
        <table className="combat-table">
          <thead>
            <tr>
              <th scope="col">傷害排名</th>
              <th scope="col">額外點數</th>
              <th scope="col">頭飾品質</th>
              <th scope="col">禮包</th>
            </tr>
          </thead>
          <tbody>
            {WORLD_BOSS_RANKS.map(([rank, pts, qual, box]) => (
              <tr key={rank}>
                <th scope="row">{rank}</th>
                <td>{pts}</td>
                <td>{qual}</td>
                <td>{box}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>世界王禮包開啟內容（各項獨立擲骰）</h3>
      <div className="card-upgrade-scroll" role="region" aria-label="世界王禮包機率表" tabIndex={0}>
        <table className="combat-table">
          <thead>
            <tr>
              <th scope="col">內容</th>
              <th scope="col">金禮包</th>
              <th scope="col">銀禮包</th>
              <th scope="col">銅禮包</th>
            </tr>
          </thead>
          <tbody>
            {WORLD_BOSS_BOXES.map(([item, gold, silver, bronze]) => (
              <tr key={item}>
                <th scope="row">{item}</th>
                <td>{gold}</td>
                <td>{silver}</td>
                <td>{bronze}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="combat-note">禮包不可交易、不會過期；限定造型全收齊或已擁有天使波利時，抽中改發高濃縮礦石。</p>
    </div>
  );
}

export function RefineGuide() {
  return (
    <div className="combat-guide">
      <h2 id="refine-title">裝備強化</h2>
      <p className="combat-lead">精煉、升星、洗鍊與裝備商人</p>
      <h3>精煉（鐵匠）</h3>
      <p>礦石售價（礦石商人）：鈽岩石 75、鋁原石 200、鋁 1,250、神之金屬 1,750 卡普拉點數。+5 以上精煉失敗裝備與打孔消失，但鑲嵌卡片會先退回卡冊不會消失。V0.27.0 起精煉 +8 以上（到 +9、+10）可勾選「鐵匠的祝福」：失敗時裝備不會損壞、精煉值不變，每次消耗 1 個，成功也消耗；轉蛋可抽到，也能交易。V0.28.2 起打孔改用「{v0282.holePunch.name}」：遠征副本管理員「兌換」分頁每個 {v0282.holePunch.medalPrice} 枚遠征勳章、不限每週次數，打 1 孔用 1 個（各孔價格相同）。</p>
      <p>精煉倍率是逐級累加：+1～+4 每級 +4%、+5～+7 每級 +6%、+8～+10 每級 +12%，+10 合計 ×1.70；武器與防具倍率相同。可精煉部位為武器、身體、盾牌、上段頭飾、披肩與鞋子（飾品、中段／下段頭飾與初始裝備不可精煉）。</p>
      <div className="card-upgrade-scroll" role="region" aria-label="裝備精煉表" tabIndex={0}>
        <table className="combat-table">
          <thead>
            <tr>
              <th scope="col">等級</th>
              <th scope="col">數值倍率</th>
              <th scope="col">成功率</th>
              <th scope="col">礦石（每次 1 個）</th>
              <th scope="col">手續費</th>
            </tr>
          </thead>
          <tbody>
            {REFINE_ROWS.map(([lv, rate, ore, fee]) => (
              <tr key={lv}>
                <th scope="row">{lv}</th>
                <td>×{refineMultiplier(levelOf(lv)).toFixed(2)} <small>（本級 +{Math.round(REFINE_STEPS[levelOf(lv) - 1] * 100)}%）</small></td>
                <td>{rate}</td>
                <td>{ore}</td>
                <td>{fee}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>升星（鐵匠 → 升星／洗鍊）</h3>
      <p>每星 ×1.05，逐星相乘（★10 = 1.05¹⁰ ≈ ×1.629）。失敗僅掉 1 星，裝備與卡片不消失；初始裝備以外的所有部位（含飾品）皆可升星。</p>
      <p className="combat-note">計算順序：裝備最終倍率 = 精煉倍率 × 升星倍率（再乘難度裝備本身的倍率），同時套用在基礎 ATK／MATK／DEF、裝備固定效果、隨機與難度詞綴、技能詞綴傷害；鑲嵌卡片不吃精煉與升星。例：+10★10 = 1.70 × 1.629 ≈ ×2.77。依 2026-12-20 HANS 客戶端（精煉表 <code>[.04×4, .06×3, .12×3]</code>、升星 <code>1.05^星數</code>）。</p>
      <div className="card-upgrade-scroll" role="region" aria-label="裝備升星表" tabIndex={0}>
        <table className="combat-table">
          <thead>
            <tr>
              <th scope="col">星數</th>
              <th scope="col">數值倍率</th>
              <th scope="col">成功率</th>
              <th scope="col">材料（每次 1 個）</th>
              <th scope="col">手續費</th>
            </tr>
          </thead>
          <tbody>
            {STAR_ROWS.map(([lv, rate, mat, fee]) => (
              <tr key={lv}>
                <th scope="row">{lv}</th>
                <td>×{starMultiplier(levelOf(lv)).toFixed(3)}</td>
                <td>{rate}</td>
                <td>{mat}</td>
                <td>{fee}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3>傳說洗鍊與裝備商人（2026-12-10 更新）</h3>
      <ul className="combat-key-points">
        <li><strong>傳說洗鍊</strong>：消耗 1 個鈽鐳礦石或鈣礦石＋11,600 卡普拉點數，重抽指定一條詞綴且必換不同項。<strong>12/10 規則</strong>：技能詞綴洗鍊以操作角色目前職業為準，<strong>三轉角色洗 T3 以上傳說裝可洗出自身三轉技能</strong>。<a href="?page=combat#reforge">前往 16 職三轉洗鍊詞綴速查 →</a></li>
        <li><strong>裝備商人</strong>：整點刷新 8 格貨，每帳號每日限購 3 件（裝備＋卡片合計），買到的裝備綁定帳號。<strong>12/10 規則</strong>：進貨清單改依目前操作角色分別計算；貨源為已通關 MVP 的第一章一周目與第二章關卡（T6），不賣周目與節慶裝。</li>
      </ul>
    </div>
  );
}

export function LibraryTablesGuide() {
  return (
    <div className="combat-guide">
      <h2 id="library-title">遊戲圖書館系統速查</h2>
      <p className="combat-lead">
        整理自 HANS 遊戲內普隆德拉圖書館與 2026-12-10 客戶端設定，收錄無限之塔詛咒、試煉洞窟、轉生與帳號規則。
      </p>

      <details className="combat-details" open>
        <summary>無限之塔：14 種詛咒與分數／塔點加成</summary>
        <ul className="combat-key-points">
          <li><strong>可用格數</strong>：<code>1 + floor(已通過最高樓層 ÷ 10)</code>，最高 8 格（通過 70 層）；每選 1 階（Ⅰ→Ⅱ→Ⅲ）佔 1 格，開局鎖定、續局沿用。</li>
          <li><strong>分數與塔點</strong>：分數加成為所選詛咒加總（不影響過關門檻）；塔點加成＝分數加成的一半。8 格全選最高加成約為分數 +84%、塔點 +42%。</li>
          <li><strong>加速與限制</strong>：二轉以上可進場；新樓層最高 x2、已通關樓層最高 x4（按 V 切換）；切到背景會暫停，無保存升級功能。</li>
        </ul>
        <div className="card-upgrade-scroll" role="region" aria-label="無限之塔 14 種詛咒表" tabIndex={0}>
          <table className="combat-table">
            <thead>
              <tr>
                <th scope="col">詛咒</th>
                <th scope="col">效果（Ⅰ／Ⅱ／Ⅲ）</th>
                <th scope="col">分數加成</th>
              </tr>
            </thead>
            <tbody>
              {TOWER_CURSES.map(([name, effect, bonus]) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>{effect}</td>
                  <td>{bonus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      <details className="combat-details">
        <summary>試煉洞窟（個人副本）各章周目獎勵表</summary>
        <p>V0.28.13 起通關第四、五章尾關可解鎖對應進度。惡夢、地獄每日各 1 次，與普通分開計算。<a href="?page=combat&solo=1#newsys">個人副本規則</a></p>
        <ul className="combat-key-points">
          <li><strong>條件與次數</strong>：帳號曾打倒第一章一周目迷宮森林 MVP；單人限定、普通每日 3 次（0:00 重置）；入場費開打即扣、失敗不退。</li>
          <li><strong>勳章與套裝</strong>：打倒 MVP 且對局滿 14 分鐘拿全額勳章（撐滿 5 分鐘失敗拿 1/3 安慰獎，至少 1 枚，與團本共用每週 2,500 枚上限）；打倒 MVP 必寄 1 件自選或隨機 T8 套裝部件（綁定帳號，不出武器）。</li>
        </ul>
        <p className="combat-note">下表為前三章普通難度的舊版參考值。V0.28.3 起副本勳章調高，實際獎勵以遊戲內為準。</p>
        <div className="card-upgrade-scroll" role="region" aria-label="試煉洞窟進度對照表" tabIndex={0}>
          <table className="combat-table">
            <thead>
              <tr>
                <th scope="col">帳號最高通關進度</th>
                <th scope="col">入場費</th>
                <th scope="col">場內裝備 Tier／套裝加成</th>
                <th scope="col">勝利勳章</th>
                <th scope="col">安慰獎</th>
              </tr>
            </thead>
            <tbody>
              {SOLO_CAVE_ROWS.map(([prog, fee, setInfo, win, fail]) => (
                <tr key={prog}>
                  <th scope="row">{prog}</th>
                  <td>{fee}</td>
                  <td>{setInfo}</td>
                  <td>{win}</td>
                  <td>{fail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      <details className="combat-details">
        <summary>轉生公式、坐騎、新帳號交易上限與公會倉庫</summary>
        <ul className="combat-key-points">
          <li><strong>轉生（Base Lv 70 起）</strong>：最多 10 次，每次 +75 可分配素質點（上限 +750）；每局開場額外獲得 <code>放逐 +ceil(r÷2)</code>、<code>重抽 +floor((r+1)÷3)</code>、<code>專注 +floor(r÷4)</code>（10 轉再 +1，10 轉總計放逐 +5、重抽 +3、專注 +3，並多 1 次開場技能選擇）。</li>
          <li><strong>租用坐騎（坐騎管理員）</strong>：3,000 卡普拉點數租 48 小時（最多累積 14 天），有效期間六圍各 +5；遠征按 R 上坐騎移速 +15%（不可攻擊／放技，切換冷卻 2 秒）。PvP 不帶坐騎加成。</li>
          <li><strong>新帳號交易上限</strong>：角色等級 20 以下或帳號建立未滿 3 天，透過交易累計最多收 499,999 卡普拉點數（與拍賣所、擺攤上架總額合計不得達 500,000）。</li>
          <li><strong>公會倉庫</strong>：共 100 格，可存裝備與卡片（同卡堆疊 1 格）；入會滿 24 小時方可取出，每帳號每日最多取出 5 件（會長不限）、存入 30 件（自己存入的裝備可隨時拿回）。</li>
          <li>V0.28.24 起<a href="?page=combat&guild=1#newsys">公會倉庫</a>顯示今日剩餘領取次數。會長、副會長可批量清理物品，每日有上限，刪除後無法復原。</li>
          <li><strong>角色改名</strong>：帳號通關一周目後每角色免費改名 1 次，第二次起 300,000 卡普拉點數（24 小時冷卻、舊名保留 7 天）。</li>
        </ul>
      </details>

      <p className="combat-note">來源：HANS 2026-12-10 普隆德拉圖書館與客戶端靜態設定；伺服器端動態調整以遊戲內公告為準。</p>
    </div>
  );
}
