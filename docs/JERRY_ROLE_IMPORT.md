# 新增角色匯入（角色專用，與完整備份隔離）
在模擬角色管理下開啟「新增角色匯入（不覆蓋存檔）」，選取 1 MB 以下的 .json 檔（只讀入文字預覽，不自動提交），或貼入**一個角色** JSON。例如（合成結構示例，不代表實際角色）：
```json
{
  "format":"ro-card-loadout-role-v1",
  "name":"新模擬角色",
  "draft":{
    "off":"shield","extra":{},"selected":{},"locked":{},
    "lap":1,"job":"swordsman",
    "settings":{"mode":"damage","priority":"pickupRadius%","source":"all","kind":"all","maxPlus":2,"baseline":"","baselineCardGs":null,"target":""},
    "minimums":[],"preserve":[]
  }
}
```
draft 使用既有現行角色 Draft/rules schema。若選卡，`selected` / `required` 記錄精確孔位與版本 key（一般改階 `id:0:lap`，+ 值或團本版本依圖鑑實際 key）。指定裝備需精確 item ID 和可用版本。未明確知道的數值不得捏造。完整四方案（選填）用 `weaponPlans.scope="full-v1"`、四個 stored slot，active slot 為 null；其他為完整 Scheme。未知結構、危險物件鍵、無效規則／版本、過大或不合法 JSON 拒絕。入口不接受 owned、inventoryJournal、卡價、歷史、角色總表或完整備份。

按「新增並選取角色」會先預檢目前資料與角色格式，再確認；同名或重複內容提示，永遠另建新 UUID，不覆蓋既有角色。取消不寫入。確定後一次 durable commit：保存離開角色當前草稿／未另存工作區，新增並選取角色；原其他角色、所有快照、四格備份、卡冊／交易歷史、價格、配方及本機收藏保持。匯入的插卡是模擬資料，不消耗或修改實際卡冊。若本機資料損壞、跨分頁已更新、收藏／歷史無法核對、舊規則歷史角色或儲存失敗，拒絕匯入，不進行部分寫回。既有完整備份入口維持原行為。

角色內容私人，勿提交到公開 GitHub；測試只採合成資料。角色匯入不建立歷史 GS/DPS；目前角色試算沿用既有公式，未知項目不冒充實測。
