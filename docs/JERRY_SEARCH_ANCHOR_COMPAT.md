# JERRY V1 G：舊 Chromium 搜尋與手機首屏相容性

- 共同候選 #64 遠端 Chrome 原完整 smoke 通過；本地 Chromium 131 重現全站搜尋普隆德拉原野後焦點正確但標題頂端 0.23px，sticky header 底 61px、CSS scroll-margin 80px 仍遮擋。正常 `scrollIntoView` 及 focus 流程保留，僅當 heading 實際位於 sticky header 下時，依實際位置與既有 margin 補償 document scroll。直接關卡連結與搜尋沿用同一段定位。
- 修復首個定位問題後，原完整 lookup 在同一舊 Chromium 390px 再暴露裝備列表首筆的 y=785、底部導覽頂端779；原候選直接載入也可重現。只縮小手機裝備列表折疊收藏區及前方篩選垂直間距，收藏區保持至少44px、展開和其他分類不改；未更改原功能、搜尋結果或測試斷言。
- 以舊 Chromium 實際原樣跑既有 lookup smoke，核對實際 mobile/desktop、焦點、sticky header 與 first result。正式 CI 遠端另驗；不得視為 V1 完整實證或發布核准。
