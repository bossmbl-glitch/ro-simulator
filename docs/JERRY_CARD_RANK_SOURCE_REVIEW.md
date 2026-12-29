# RC3 四張卡片分級來源差異（只讀）

查核基準 e8abed067f84c8ce93a42c652f2ed5173190aa85，tree a25147162a48668dae318bf64db52bf4fa99adb6。沒有同版遊戲畫面或實戰證據，因此保留現行欄位、GS、倍率、配方及歷史，不把怪物 rank、GS floor、fusion tier、C4C 當作同一字段或修正成一致。

## 來源與實作

- 4687/4688：`scripts/import-hans-v02831.cjs` 讀取怪物 bossRank=normal，並沿用至 gsFloorRank=normal；同時讀 RO_CARDFLOOR CL=mini 加入 fusion.tiers.mini，C4C=c5_mini。這些是不同欄位路徑。舊匯入中 CL 與 GS保底為不同欄，是否同版遊戲應一致未證，不擅自校正。
- 27298/27304：`scripts/import-hans-bd1.cjs` 明確把怪物 bossRank 與 C4C/CL 分開，CL 核對為 mini、C4C=bd1_mini 才寫入 GS保底 mini。宿主怪物本身 normal，不因此改成普通卡倍率。
- `cardRankOf` 快篩採 fusion 分級優先；`fusionTier`、`jerryFusionTier` 決定分級／配方，`cardPlusMultiplier` 優先使用 C4K 登錄倍率。GS 則 `cardScore` 用 `gsFloorRank??bossRank`；mini 才套 bossFloors.mini=20 × multiplier 下限，normal 無專屬王卡下限，但仍有計分／低分抬升／單調界線。保底不是最終GS。
- `cardOptions` exact ordinary ID 只生成 6 週目和＋1～5；沒有副本 variant。 `loadoutRecipes` 以 `jerryFusionTier` 和 `ascensionStep` 產生配方，不套用歷史 HANS 小王 ×0.2（其本身尚待核）的費率。

| ID / 名稱 | 怪物／GS保底 | 快篩／合成 | C4C | 改⁵→+5 倍率 | +5 試算GS（近／魔／遠） |
|---|---|---|---|---|---|
|4687 瘋●黑狐|normal／normal|mini／mini|c5_mini|6.325→27.255|631／631／631|
|4688 瘋●木乃伊|normal／normal|mini／mini|c5_mini|6.325→27.255|588／588／784|
|27298 古代伍坦防禦者|normal／mini|mini／mini|bd1_mini|7.59→32.706|810／810／810|
|27304 E-EA2S|normal／mini|mini／mini|bd1_mini|7.59→32.706|794／794／1235|

四張依 Jerry 12/22 升階規則逐級 5、4、3、2、2 張前階卡；費用 150、250、350、450、550 萬。累計 +5=240 張改⁵、130,500,000 點。27298/27304 在 +5 的王卡保底為 round(20×32.706)=654，其他二張無獨立王卡保底。歷史欄位來源並不等於現行 Jerry 遊戲確定等級。两模型 `jerry-current/hans-reference` 在本批卡片的各階 GS 試算相同。

`cardRankEvidence` 是純讀取證據：確切四張普通 ID 才顯示，未知副本位移或非本批返回 undefined；GS 保底欄不存在時顯示未登錄及模型回退，不靜默補。圖鑑 CardDetail 添加折疊說明，不更動原卡片標題、卡冊、角色、GS、倍率、工序、費用或篩選。測試 pin 目前來源分欄、原迴圈數值和兩種成本路徑，不校正不同版本；日後同版遊戲證據到齊才重新審查欄位。
