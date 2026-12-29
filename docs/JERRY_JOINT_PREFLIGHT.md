# JERRY V1 雙線共同候選預驗收（08:02 後）

本地等價產品 tree：35537018e1b8fee0cbdde7018e2758ec3e3cfe05；Git 雙 parent 候選 38a4ce82cae89e02f0ade6204572c3db29e863a6，保留獨立木樁時間軸與收入/估值分支的完整歷史。兩個收入／估值 patch-id 與獨立原 patch 一致，CardLoadout.tsx 整合僅增加原估值 import/render 兩行，保留四方案共用計算。獨立遠端候選尚待依 exact SHA 驗收；本頁不是發布核准。

- 共同產品 tree：468/468 單元、typecheck、雙旗標公開 build、verify-public-dist PASS（rawGameCodeShipped=false）。實際 Chromium 六支入口 smoke：木樁／時間軸、單卡、四方案、收入、估值各 390/1280px，P0庫存 390px 皆 PASS。
- P0/P1 固定合成角色跨入口：Codex 原獨立測試提交 d7d9372f907ea54900407af7894d89f295186c15 僅新增 `jerry-v1-cross-module-smoke.mjs`；已精確取用原測試並以共同產品 tree 重跑，320、390、1280 px 全部 PASS。核對 exact 卡片、天賦、手填 GS、升階差額、現況保持、四方案與實際切換、凍結歷史和模擬不寫真實卡冊；非實際遊戲同版公式證據。
- A Google Drive：另在同一產品 tree 用 dummy client ID 本地 public build，原 mock 與新增競態 mock PASS，細節見 JERRY_DRIVE_MOCK_ACCEPTANCE.md。沒有實際帳號、appdata 或真實交易讀寫。
- 共同候選尚須 matching exact remote CI 及最終正式核准；合成測試不能填補真實角色技能、39效果、伊芙莉特差異、實際庫存轉移、全面版本化及真實Google跨裝置缺口。
