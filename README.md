# 天帝将棋

[対局する](https://tenkai-t.github.io/ai-shogi/)　｜　スマートフォン・PC向けの日本語将棋アプリ

初期設定は先手、Lv.5、平手、時間無制限。駒と移動先の順にタップします。新規対局から「Lv.12 天帝」と思考モード「天帝」を選ぶと端末内で最長の探索を行います。CPU使用量や電池消費が増えます。公的な段級位・世界順位の認定はありません。

## v2.0 端末で動く強化版

GPUサーバーもアカウント登録も不要です。**新規対局 → Lv.12 天帝 → 思考モード「天帝」** が最長の探索設定です。環境設定の評価関数を「自動」にして、演算先のURLは空欄で使えます。

- 自動ではLv.10以上または天帝モードでHalfKPのHáoを使います。初回に約28 MBを分割取得し、各部分と復元後のファイルをSHA-256で照合します。ブラウザの保存領域に残っていれば次回から再利用できます。読み込めない場合は水匠 Petite、それも使えない場合は簡易探索に切り替えます。
- 消費電力を抑えるには、思考モードを「軽量」にし、環境設定で先読みを切ってください。軽量では水匠 Petiteを使います。
- 「メニュー → AI研究室・自分AI → 端末の動作テスト」で10秒・1分・3分の読みの速度を測り、電池残量と体感した熱さを記録できます。温度センサーの測定値ではありません。実機での発熱・電力測定は未実施です。
- 同じ研究室で「独自学習AI v2 と対局」を選べます。練習用の1手読みです。Lv.12の対局エンジンはやねうら王です。

### v2の対局試験

左側のAIから見た結果です。各開始局面で先後を入れ替え、双方に同じ思考時間を指定しました。記録は [lab/v2](lab/v2) にあります。

|対戦|1手の指定時間|勝敗|実測時間の中央値（左 / 右）|棋譜|
|---|---:|---:|---:|---|
|Háo 対 水匠 Petite|45 ms|70勝26敗|55 / 55 ms|[96局](lab/v2/htest.jsonl.gz)|
|Háo 対 水匠 Petite|160 ms|13勝11敗|177 / 175 ms|[24局](lab/v2/long.jsonl.gz)|
|Háo 対 Fairy-Stockfish|80 ms|2勝10敗|99 / 91 ms|[12局](lab/v2/ext-hao.jsonl.gz)|
|水匠 Petite 対 Fairy-Stockfish|80 ms|4勝8敗|95 / 90 ms|[12局](lab/v2/ext-petite.jsonl.gz)|

やねうら王はNode.jsで実行したWebAssembly版で、各1スレッド、ハッシュ16 MiB指定。外部対局には [Fairy-Stockfish](https://github.com/fairy-stockfish/Fairy-Stockfish/commit/5b8b874eb04f58e59137d09d79c84f2d28a994ca) のネイティブ版（AVX2・largeboards）と [将棋用評価関数](https://github.com/fairy-stockfish/fairy-stockfish.github.io/blob/master/nnue.markdown) shogi-9ab5e57f31d0.nnue を使用しました。外部エンジンとその評価関数は同梱していません。複数の対局を並行して実行し、160 msの試験でプロセスが停止した後、未完了の5局を再実行しました。試験ごとに開始局面やCPU負荷が異なります。45 msでの改善は明確ですが、160 msと外部対局は標本が小さく、実際のLv.12の勝率や段位は推定できません。

独自AIは従来の自己対局1,000局から採用手と他の合法手の差を学習しました。駒取り・成り・王手・取り返しの有無など25特徴を利用。学習92,764組、評価23,560組で、採用手を比較対象より高く評価した割合は78.91%です。評価用の開始手順で旧試作v1と先後を入れ替え、双方1手読み・同じ再訪回避条件のPython検証で[194勝6敗](lab/v2/pduel.jsonl.gz)でした。ブラウザ版とは同点の候補の順番が異なる場合があります。

### 再検証

リポジトリのルートで実行します。Python側はcshogi、numpy、再学習時はscikit-learnを使います。report.pyは追加344局の合法性・先後ペア・勝敗を検査します。対局スクリプトは指定した出力に追記します。再学習は作業用のコピーで行ってください。

```sh
python lab/report.py
ENGINE_A=hao TIME=1 node lab/arena.mjs 96 0 45 45 quick.jsonl
ENGINE_A=hao TIME=1 node lab/arena.mjs 24 100 160 160 longer.jsonl
# 外部対局では ENGINE_B にUSI実行ファイル、NET にNNUEファイルの絶対パスを設定
ENGINE_A=hao OPPONENT=fairy TIME=1 node lab/arena.mjs 12 0 80 80 external.jsonl
gzip -dc lab/matches.jsonl.gz > matches.jsonl
python lab/policy.py matches.jsonl
python lab/duel.py matches.jsonl --fresh > duel.jsonl
```

## 遊び方

- 対局はAI、同じ端末を使う2人対戦、AI研究室の観戦に対応。新規対局で強さ、棋風、手番、駒落ち、時間、入玉規則を選べます。中断、投了、入玉宣言は「その他」から操作します。
- 天下統一は12地域の棋神十二将との連戦です。無限道場は連勝に応じて強くなります。棋力認定は実戦3局と問題3問で判定するアプリ独自の目安です。
- AI師匠は候補手を比較し、未来盤面で推奨手順を再生します。全手分析は1局面およそ210msの簡易検討で、評価の揺れがあります。「神の一手」は指した最善手のうち次点との差が最大のものです。勝率換算はしていません。
- 道場には毎日の一局、実戦詰将棋30問、逆転チャレンジ、定跡練習、囲い・戦法・用語の解説があります。実戦問題は代表手順で採点し、別解は完全には判定しません。
- 「自分AI」は端末内の直近30局から特徴を抽出し候補に重みを付けます。Lv.12は棋風の補正や手加減なしでエンジンの選択を優先します。
- 棋譜はKIF、CSA、SFENに対応。SFENは局面単体です。端末データの削除前に棋譜庫でJSONに書き出してください。追加復元は棋譜を2人対戦用として読み込みます。成績や設定、残り時間は移行しません。
- [日本将棋連盟の対局規則](https://www.shogi.or.jp/match/taikyoku_rules/)を参考に、千日手・持将棋は本アプリではその場で無勝負として終了します。時間は切れ負け制、バックグラウンド移行で中断します。

## 実行環境

静的ファイルのみで対局できます。ローカルではルートで `python -m http.server 8080` を実行し localhost で開いてください。初回はオンラインでデータを保存し、共有メモリを利用するため1回再読み込みします。Service WorkerでCOOP/COEPを設定するためHTTPSかlocalhostが必要です。WebAssembly SIMD・共有メモリが使えない場合は簡易探索に切り替わります。環境設定で稼働中のエンジン名を確認できます。

やねうら王のWebAssembly版を専用Workerで動かします。軽量、本格、天帝は最大1、2、4スレッドを使います。K-Pには水匠 Petiteが内蔵されています。HalfKPには必要時に評価関数を読み込みます。GPU向けのdlshogiや再配布条件の未確認のモデルは同梱していません。

## 初版の検証と学習

Node.js 22以降、Python 3.12、numpy、cshogi を使用。以下はリポジトリのルートから実行します。

```sh
node lab/rules.test.mjs
gzip -dc lab/matches.jsonl.gz > matches.jsonl
python lab/audit.py matches.jsonl
node lab/arena.mjs 100 0 3200 800 trial.jsonl
TIME=1 node lab/arena.mjs 6 0 240 65 clocks.jsonl
node lab/tactics.mjs
python lab/compose.py matches.jsonl practice.mjs
python lab/train.py matches.jsonl lab/experiment
python lab/compare.py matches.jsonl lab/v1 lab/experiment > comparison.jsonl
```

- [全対局の記録](lab/matches.jsonl.gz) は同じやねうら王7.63 K-Pの1スレッド、各16MiB指定。CPUはIntel Xeon Platinum 8573C。10種類の序盤から500の異なる局面を用意して先後を交換し、1手の目標探索量を3,200対800ノードとしました。予備100局は80勝20敗、これを含む1,000局は873勝127敗で引き分けなし。全91,635手をcshogiで別途再検査し、全局終局を確認。対局ペアの得点平均による近似95%信頼区間は85.4〜89.2%。この条件に限った相対Elo差は約335です。実際のアプリのレベル間の差や他のソフトに対する勝率には換算できません。
- [時間制試験](lab/timed.jsonl) は240ms対65msの6局で5勝1敗。別途[30局面の詰みテスト](lab/tactics.json)では、2スレッド・1手500msで代表初手との一致は23/30、探索速度中央値は約28万ノード/秒でした。Nodeプロセスの試験終了時常駐メモリは約726MiB。実機の発熱・消費電力の検証は未実施です。
- 学習は対局から分離しています。CPUで26,501局面を学習・評価用に分割。局面と持ち駒から勝敗・探索値を推定する小型ネットワークと、序盤の候補手別の成績を生成します。[試作v1](lab/v1)はやねうら王用のNNUEファイルとは形式が異なります。compare.pyは2つの研究用モデルを同じ1手読みに接続し、保留した開始局面で対戦させます。勝敗、指し手、局面IDを記録します。候補の成績向上は未検証のため、実戦用の評価関数は変更していません。出力先をバージョンごとに分け、以前のディレクトリを指定すればそのモデルで再試験できます。

## 任意の演算サーバー

`node lab/server.mjs` は127.0.0.1の8181番で動作します。デフォルトは同梱エンジン。ENGINE_A と ENGINE_B に使用許諾を確認したUSI実行ファイルの絶対パス、ENGINE_DIR に作業ディレクトリ、THREADS にスレッド数を指定できます。POST /think が局面・探索条件を受け取り、Aの指し手と、指定時はBの比較結果を返します。強さの改善を確認するまで対局にはAのみを採用します。自分の端末外で使う際はアクセス制御、TLS、利用量制限を備えた専用のプロキシを用意し、アプリの環境設定でHTTPSのURLを設定してください。公開ページは専用サーバー未接続です。クラウド契約や利用料の発生はありません。

## 同梱物

- [@mizarjp/yaneuraou.halfkp.noeval 7.6.3-alpha.0](https://www.npmjs.com/package/@mizarjp/yaneuraou.halfkp.noeval/v/7.6.3-alpha.0) の未改変の実行ファイル。[GPLv3](engine/LICENSE.md) ・ [ソースとビルド手順](https://github.com/mizar/YaneuraOu.wasm/tree/c9c34f240f89b611ca34060466e61220b0d3180c)。
- nodchip氏の[Háo評価関数](https://github.com/nodchip/tanuki-/releases/tag/tanuki-.halfkp_256x2-32-32.2023-05-08) は[同梱ライセンス](engine/hao/COPYING.txt)参照。nn.binは lab/pack.py で可逆圧縮し、元データを lab/hao.mjs の decode() で復元できます。FV_SCALE は20。
- K-P版は [@mizarjp/yaneuraou.k-p 7.6.3-alpha.0](https://www.npmjs.com/package/@mizarjp/yaneuraou.k-p/v/7.6.3-alpha.0) の未改変の実行ファイルです。やねうら王、Mizar、たややん氏の水匠Petite (2021-11)。[GPLv3](engine/LICENSE.md) ・ [対応するソースとビルド手順](https://github.com/mizar/YaneuraOu.wasm/tree/c9c34f240f89b611ca34060466e61220b0d3180c)。
- shogi.mjs は tsshogi 2.3.4 を esbuild 0.28.2 で単一ESモジュールにしたものです。[MIT](tsshogi-LICENSE.txt)。
- brush.ttf は Yuji Syuku の必要な文字のみを収録しています。[SIL Open Font License](OFL.txt)。
