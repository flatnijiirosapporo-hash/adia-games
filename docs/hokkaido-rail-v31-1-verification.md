# 北海道鉄道開拓史 第31.1版 検証記録

2026-12-10 / 基点 40943a8d335a0473ddeaf98fe2211ab043929dea

## 実装

- 会社・運転士画面は同じ assets/hokkaido_rail_company_v31.js を参照。エンジン自体は変更せず、配信識別子は31.1。
- 住宅・商業・観光の駅別開発、季節需要、路線休止・復活、自治体支援と活性化報酬の操作を既存保存処理へ接続。
- 路線別の残り便予想収支、前日実績、駅別利用者上位20件を表示。
- 独自SVGで駅周辺の等角投影都市を描画。人口で住宅数、施設レベルで建物数・高さを変更。運行中の列車を模式表示し、動きを減らす端末設定に対応。
- 既存の会社保存キー・会社ID・保留実績キー・自由建設取込形式を維持。

## 確認済み

- node --test hokkaido_company_regression.test.js：6件合格。旧版データ移行、資金・車両・進捗・会社ID保持、開発費用、上限、資金不足、休止・復活、手動実績の重複拒否、残り便のみの自動計上、駅利用者集計、支援の一度限り受取、四季循環。
- Edge headless / Playwright：実際の会社HTMLで開発、保存・再読込、駅選択とキーボードフォーカス、休止・復活、ランキング、セーブ1/2切替、保存容量エラーの取消し、並行更新拒否、運転士画面への移動。JavaScriptページエラー0件。
- PC 1280px、スマートフォン390pxで表示確認。スマートフォンのページ横はみ出しなし。
- node --check と git diff --check 合格。

ブラウザテスト再実行：Playwrightを用意して node tests/hokkaido_company_browser.cjs。既定ブラウザはmsedge、BROWSER_CHANNELで変更可能。SCREENSHOT_DIRで画像保存先を指定。外部タイル通信はテスト時に遮断。

## 全体テストの既存失敗

node --test：70件中19件合格、51件失敗。変更前コミットを別ディレクトリへ展開した比較実行は64件中13件合格、同じ51件が失敗。新規失敗0件。主な原因は既存テストが親ディレクトリのファイルを参照することと、既存のキャッシュ識別子等の期待値不一致。無関係なゲームのコードは変更していない。

失敗したテスト：

- flag_game_build_identity.test.js
- flag_game_cache_bust.test.js
- flag_game_core.test.js
- flag_game_data.test.js
- flag_game_flow.test.js
- flag_game_integration.test.js
- flag_game_quality.test.js
- flag_game_selfcontained.test.js
- japan_drive_integration.test.js
- jump_cache_bust_fix.test.js
- jump_runtime_legacy_canvas.test.js
- jump_selfcontained_runtime.test.js
- jump_touch_compatibility.test.js
- jump_tuning_controls_realism.test.js
- moon_jump_game.test.js
- moon_tap_runtime.test.js
- non_target_behavior_guard.test.js
- number_highlow_cache_and_message.test.js
- number_highlow_ui_unify.test.js
- question_bag_integration.test.js
- question_bag_runtime.test.js
- question_bank_core.test.js
- question_game_manifest.test.js
- selfcontained_question_hosts.test.js
- shape_puzzle_500.test.js
- shape_puzzle_core.test.js
- shape_puzzle_data.test.js
- shape_puzzle_flow.test.js
- sst_safety_500_quality.test.js
- tkk_fixed_banks_500.test.js
- tkk_fixed_content_quality.test.js
- tkk_fixed_runtime_usage.test.js
- tkk_generator_runtime_usage.test.js
- tkk_generators_500.test.js
- tkk_selfcontained_build.test.js
- top_all_games_catalog.test.js
- top_moon_jump_integration.test.js
- top_q500_cache.test.js
- top_responsive_layout.test.js
- top_shape_visibility.test.js
- top_static_fallback.test.js
- top_unified_games.test.js
- top_world_trip_integration.test.js
- train_cab_ui_redesign.test.js
- train_cache_fix.test.js
- train_integration.test.js
- train_loop_resilience.test.js
- train_start_resilience.test.js
- world_double_jump_cache.test.js
- world_trip_game.test.js
- world_trip_jump_difficulty.test.js

## 今回の範囲外・未検証

都市マップは駅単位の模式表示基盤。自由な区画配置、地形編集、道路敷設、実地形に沿う立体都市、3D運転画面は未実装。運転士モードの長時間実走・全車種・全路線は未検証。公開先の配信結果はGitHub反映後に別途確認する。
