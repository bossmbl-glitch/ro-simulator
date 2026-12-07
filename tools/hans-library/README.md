# HANS 官方圖書館自動快照

每天抓官方主程式檔，解析遊戲內圖書館全文，與上一份快照比差異，輸出 `latest-diff.md`。

- 只讀官方公開的靜態程式檔，不登入、不開遊戲、不執行遊戲程式碼。
- 快照與報告存在 repo 外：預設 `C:\AI-Workspace\_artifacts\hans-library`（可用第一個參數改）。**不要把快照、官方程式檔或圖書館全文提交進 Git。**
- 解析器（`libstatic.mjs`）依官方打包後的函式縮寫（yt、pe、rs 等）抽內容，改自他人分享的做法；官方改打包就會抽不到，報告開頭會出現「警告」。
- 差異只列文字新增與消失，要不要改維基由人判斷。

## 使用

```
cd tools/hans-library
npm ci
node update.mjs [輸出資料夾]
```

輸出：`current/library.txt`（最新全文）、`history/`（舊版）、`state.json`、`latest-diff.md`、`latest-run.txt`。

## 排程

本機 Windows 排程「HANS Library Snapshot」每天 00:12、18:12 執行（執行副本在 `C:\AI-Workspace\_tools\hans-library`，改這裡的程式後要同步過去）。