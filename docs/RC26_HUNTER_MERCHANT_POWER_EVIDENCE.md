# RC26 JERRY 0.28.31 三項有基值、威力不明技能
基準 RC25 0dbdbc0ffe01fb3243755c9a18260e99ca8ea250；public/data/skills.json SHA256 aa14622e9fe5989fe9d7b9bb6fccdd3f9784ffb22ffde618f1a9f710c8c71161，來源版本0.28.31，原來源 SHA256 111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c；0.28.35 archive profession pack 明載來源0.28.31、gitBlob 7cbedf910ef82f65182cb505ea095ef3a5dc384b。保留版本隔離。

|技能|基值/CD|確認的條件|不能確定|
|---|---|---|---|
|arcane_shot 祕法射擊（hans-registered）|19.8／2.6秒|射向最大敵群，命中後釋放脈衝，拉動周圍非首領；升級傷害+20%|近/遠/魔或混合power函數；箭和脈衝是否為兩傷害事件；主/副傷害比例及段數|
|fire_arrow 火焰箭（hans-registered）|12.1／2.8秒|直接爆炸傷害並燃燒命中區，外圈另有燃燒；升級傷害+20%、範圍+6%|近/遠/魔或混合power函數；12.1歸屬直接/燃燒；DoT基值、tick間隔/時長/層數和外圈比例|
|zeny_rain 撒錢術（wiki-review）|8／9秒|歷史維基審閱描述三波金幣、一般怪暈1.2秒/金錢攻擊+50%十秒；首領免暈/所有傷害+30%十秒；RC25 explicit mark已獨立銜接|8每波或整招、威力類型、落點與同目標命中數、首擊先上標記或先傷害、是否計入自身傷害|

三筆共同 type:null/tags:[]/cast:[]、sourceType:basic；scripts/import-hans-skills.cjs readFactory 僅在可識別且唯一正值時匯出 baseDamage，非事件完整口徑。舊 combat-compatibility 0.15.1/神格0.17.3、元件資料2026-12-29 version:null、公開計算器0.37 均不足以證明同版 power；職業倍率不等於威力選取。不新增推測數值。可等待合法同版來源，或同版本固定其餘條件、單一變數 STR/DEX/INT 的主副目標、命中時間、燃燒與標記前後紀錄。
