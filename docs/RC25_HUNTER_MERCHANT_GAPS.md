# RC25 獵人／商人技能缺口（JERRY 舊圖鑑 0.28.31）

基準公開 RC24 `544d3e187df0457bc1890ac171ff821138e0101b`，技能史料 `public/data/skills.json` source V0.28.31。51 項唯一技能中已有 23 項普通目標基礎單段估算；28 項無數值，細分17明載傷害、1未知、10支援控制。歷史 HANS 19明示事件不等於現行JERRY。

| 技能 | 缺少證據 |
|---|---|
| double_strafe | base + segments |
| arcane_shot | power + splash ratio |
| fire_arrow | power + direct/DoT |
| blitz_beat | hit base + nearby |
| claymore_trap | base + hit count |
| electric_shocker | base |
| warg_strike | base + nearby |
| zeny_rain | power + per wave + application order |
| cart_rush | base + hit rule |
| vending | explosion base + range |
| demonstration | tick base + interval |
| call_homunculus | attack base + first cast |
| summon_flora | base + interval + target |
| cold_slower | base |
| flame_launcher | each segment base |
| silver_sniper | base + first cast |
| hells_plant | base + nearby |
| mandragora_howl | unknown direct damage |

有基值但威力選取未核：arcane_shot 19.8、fire_arrow 12.1、zeny_rain 8
純支援／控制（非直接傷害，不填0）：concentration、detecting、sandman、fear_breeze、crazy_uproar、enlarge_weight、weapon_perfection、potion_pitcher、chemical_protection、neutral_barrier

本次可安全增補：撒錢術歷史維基審閱文字（wiki-review，不是官方註冊原文）標記一般怪金錢攻擊 +50%，明示狀態時原始基傷186→279，首領僅條件因子×1.3，不套普通怪估算；不自動計入戰報與DPS、未代表實戰。
