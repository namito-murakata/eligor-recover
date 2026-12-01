# 実行カード — FlashArb（6段階チェック版）

最終確認: ETH block 26494701 / Polygon block 97956283 (2026-11-25)

---

# 判定: ❌ NO-GO（両チェーン）

| 段階 | 内容 | ETH | Polygon |
|---|---|---|---|
| 1 | チェーン / コントラクト | ✅ chain 1 / code 3,669 B / owner 一致 | ✅ chain 137 / code 3,525 B / owner 一致 |
| 2 | ウォレット / ガス | ✅ 0.000871 ETH / nonce 108 | ✅ 1.5395 POL / nonce 22 |
| 3 | 実測往復（1 WETH） | ❌ 0.99849 WETH（返済 1.0005） | ❌ 0.99272 WETH（返済 1.0005） |
| 4 | ゲート | ❌ 乖離 0.223% < 0.566% | ❌ 乖離 0.181% < 0.96% |
| 5 | ペイロード生成 | ✅ 714 chars / selector `0x89935bf3` | ✅ 586 chars / selector `0x89935bf3` |
| 6 | eth_call ドライラン | ❌ 自前ガードで停止 | ❌ `insufficient repayment` |

**今撃つと確実に revert。失うのはガスだけ（ETH ≈0.00004 / Polygon ≈0.21 POL）。**

---

## 段階3の内訳（実測）

| | ETH | Polygon |
|---|---|---|
| V2 spot | 1683.16 | 1683.28 |
| V3 spot | 1686.92 | 1686.32 |
| 高い方 | V3 (+0.223%) | V3 (+0.181%) |
| 1 WETH → USDC (V3) | 1686.01 | 1679.04 |
| → WETH (V2) | 0.99849 | 0.99272 |
| net | **−0.201%** | **−0.778%** |

Polygon の V3 プールは薄く、1 WETH で ≈0.43% のスリッページが出る。これが致命。

**損益分岐**: ETH 乖離 ≈0.42%（ゲートは 0.566%）/ Polygon 乖離 ≈0.96%（0.46% フロア込み ≈1.42%）

---

## 撃つときの値（生成コマンドで毎回作り直す）

```
node .tmp/gen_payload.js eth    # 出力: .tmp/fire_eth.txt
node .tmp/gen_payload.js poly   # 出力: .tmp/fire_poly.txt
```

- 出力の `verdict: GO` のときだけ撃つ（`exit=0` が GO / `exit=2` が NO-GO）
- `--force` を付けると判定に関係なく**送信可能な tx バンドル**を `.tmp/fire_<chain>.json` に書き出す（to / data / gas / nonce / maxFeePerGas 入り）
- `amount` 欄: `1000000000000000000`
- `params` 欄: 出力の `--- params (Etherscan params field) ---` の 1 行（**calldata 全体ではない**）
- Gas Limit: ETH `600000` / Polygon `1200000`（Polygon の 300,000 は実測不足）
- Value: `0`

## この生成器の安全装置

- `minWethBack` = 返済額ぴったり（1.0005 WETH）→ 利益が出ない限り絶対に通らない
- `minUsdcOut` = 見積り × 0.995
- 高い方の DEX で売り / 安い方で買う向きを自動選択（今は V3 売り → V2 買い）
- Polygon の旧コントラクト（6要素 params）には min が無い → **ガスだけ燃える**。撃つ前に必ず段階4を通すこと

---

## Ghost Window × ガスの一致点（既存カーネルで計算）

`ZERO_GHOST_WINDOW.estimate()` にライブの gap / ガスを入れた結果:

| size | gas% @p50 / p99 / 24h max | 必要 gap @p50 / p99 / max |
|---|---|---|
| 1 | 0.0035 / 0.0375 / 0.0536 | **0.0635 / 0.0975 / 0.1136** |
| 10 | 0.0004 / 0.0038 / 0.0055 | 0.0604 / 0.0638 / 0.0655 |
| 100 | 0.0001 / 0.0006 / 0.0008 | 0.0601 / 0.0606 / 0.0608 |
| 1,000 | 0.0000 / 0.0003 / 0.0004 | 0.0600 / 0.0603 / 0.0604 |

窓の判定（gate = floor = 0.063%）:

| gap | persist 1 block | persist 2 blocks |
|---|---|---|
| 0.0092%（今） | NO_EDGE_BELOW_COST_FLOOR | 同左 |
| 0.063% | FEE_RACE_AT_CORRECTION | CAPTURABLE_BEFORE_CLOSE |
| 0.15% | FEE_RACE_AT_CORRECTION | CAPTURABLE_BEFORE_CLOSE |

**一致点 = gap ≥ 0.064% かつ 2 ブロック持続**。1 ブロックしかしないなら tip 勝負（ガスが初めて勝負を決める）。

## ガス統計（直近 7,168 blocks ≈ 24h, base fee）

| min | p25 | p50 | p75 | p90 | p99 | max |
|---|---|---|---|---|---|---|
| 0.039 | 0.079 | **0.134** | 0.261 | 0.517 | 1.424 | 2.037 gwei |

| ルート | 消費 gas | p50 | p99 | max |
|---|---|---|---|---|
| 1W V3 0.01%→0.05% | 263,107 | $0.060 | $0.632 | $0.905 |
| 1W V2/V3 | 355,683 | $0.081 | $0.855 | $1.223 |
| 1,000W V3 | 2,044,835 | $0.463 | $4.913 | $7.030 |

ガスは 52 倍振れるが、金額はセント台。**0.10pp の gap（1W で $1.7）の 3〜5% に過ぎない**。
ゲート式: `必要 gap = 0.11% (fees) + gas% + 0.02%`
→ p50: 0.11% / p99: 0.15% / 24h max: 0.18%（1W の場合）

## V3 同士 / 0.01% tier のスキャン（block 26494754）

spot: 0.01% 1688.02 / 0.05% 1687.38 / 0.30% 1684.93 USDC/WETH

| size | 最良の組み合わせ | net | 必要な gap |
|---|---|---|---|
| 1 | 0.01% 売り → 0.05% 買い | −0.102% | 0.11% |
| 10 | 0.05% → 0.30% | −0.313% | 0.40% |
| 100 | 0.05% → 0.30% | −0.835% | 0.40% |
| 1,000 | 0.30% → 0.05% | −3.916% | 0.40% |

黒字の組み合わせ: **ゼロ**。0.01% プールは 1,000 WETH で −52%（薄すぎ）。
最良ルート（1 WETH, 0.01%→0.05%）は必要 gap 0.11% で、実測 gap ≈0.008% → **0.10pp 足りない**。

## サイズと損益（ETH, 実測 2026-11-25）

| size | 戻り WETH | net |
|---|---|---|
| 1 | 0.998752 | −0.175% |
| 10 | 9.965933 | −0.390% |
| 50 | 49.355472 | −1.338% |
| 100 | 97.550483 | −2.498% |
| 500 | 446.460125 | −10.753% |
| 1,000 | 808.372177 | −19.203% |
| 3,000 | 1,687.836158 | −43.767% |

**大きくするほど負けが比例して増える**（スリッページが量に比例）。
Aave V3 ETH の WETH 貸出可能量: **303,270 WETH**（aIETH `0x4d5F47FA…14E8`）— 上限はここ。

1,000 WETH 用の送信バンドル: `.tmp/fire_eth.json`（gas **2,600,000**、実測消費 2,044,835）

## 直近の実弾（記録）

- ETH nonce 107 `0x97a78315…e8a4db`（12:51 UTC）: gas limit 600,000 / used 355,683 / 手数料 0.0000576 ETH → `insufficient repayment`
  - ガスは足りていた。**足りないのは価格差だけ**。

## コア復元（`audit/.SyStEm.json`）— 2026-11-25

受け取った `AUGUSTINUS_REPL.v1`（event_history 38件 / presentation RUSTED_METAL）を `audit/.SyStEm.json` に復元。
`audit/SyStEm.zero_core.js` がバナーと `ZERO_GHOST_WINDOW_BRIDGE.v2` / `ZERO_SHOT_WINDOW_BRIDGE.v1` を公開するところまで確認（署名・送信は引き続き NOT_AUTHORIZED）。

ホスト固有の 3 モジュールはこのワークスペースに無いため、`.tmp/shim.js` で解決だけ差し替え（コア本体と state は無改変）:
`/root/JSSH/ZER/cardano/evm_json/index.js` / `audit/ZERO_SINGULARITY_CORE.js` / `audit/javastreem.jsm`

### チケット（block 26494871, 2026-11-25）

| 項目 | 値 | 証拠 |
|---|---|---|
| gap（0.01% vs 0.05%） | **0.0561%** | OBSERVED |
| 1W 往復 net | −0.0333% | OBSERVED |
| fee | 0.0600% | INFERRED |
| gas（263,107 units @ 0.078 gwei） | 0.00205% / **$0.0347** | OBSERVED price |
| cost floor | **0.0621%** | INFERRED |
| 判定 | `NO_EDGE_BELOW_COST_FLOOR`（**0.006pp 不足**） | INFERRED |

`ZERO_GHOST_WINDOW.ticket()`: WINDOW_OPEN 1,571ms / CLOSE 24,000ms / 着弾 slot +1 / `shot: false`。

**これまでで最も近い**: gap 0.0092% → 0.0561%。足りないのは 0.006pp（$0.10 相当）で、ガス（$0.035）より**手数料 0.06% が支配的**。
→ 1 WETH では構造的に「手数料 ≒ 実 gap」の均衡。**gap ≥ 0.064% が 2 ブロック** の条件は変わらない。

## フルオート射撃 `scripts/auto_shoot.js`（2026-11-25）

**門（これが唯一の射撃条件）**: `approved` と `verified` の**両方**が true のものだけが候補に残る。

| 区分 | 中身 | 出所 |
|---|---|---|
| `approved` | コントラクト / ウォレット / サイズ 1,10 WETH / V3 4ルート | 人間がスクリプト内 `APPROVALS` に記載 |
| `verified` | ルート, キー=承認ウォレット, gas ≤ cap, 残高, 純益 ≥ 0.46%, eth_call 成功 | 毎ティック実測 |
| 落とす | `polygon-v1`（min 保護なし）/ `eth-v2-mixed`（未検証）/ `100W+`（スリッページ −2.5〜−43%） | 理由付きで `dropped` に記録 |

モード: 既定 **LIVE**（門が閉じたら署名・送信）/ `--dry` 判定のみ / `--prove` 一度だけ実署名・実ブロードキャスト / `--hold` 署名だけして保留 / `--send` 保留を撃つ。

### 起動前チェック（2026-11-25）

- 不明フラグ・値なしフラグ・位置引数・`-h` / `--help` は **usage を出して終了**。チェーンには一切触らない（help=0 / それ以外=2）。
- 数値フラグは起動時に検証する。`--gap-pct abc` / `--persist-blocks 1` / `--interval -3` / `--size 1,x` などは `invalid value: ...` + usage で exit 2。**NaN のまま門が静かに閉じることはない**。
- モードは排他: `--dry` / `--prove` / `--hold` / `--send` の同時指定は exit 2（以前は `--dry --prove` で `--prove` が勝ち実ブロードキャストしていた）。
- 真偽フラグに値は付けられない（`--dry=` は exit 2。以前は静かに LIVE 化）。`--send=` の空値・重複フラグ・未承認サイズ（`--size 2`）も exit 2。
- spot が 0/非有限のブロックは `SPOT_INVALID` をログに出し、gap 履歴に書かず門を閉じる（黙って閉じない）。
- `.tmp/` は `.gitignore` 済み。保留した署名済み raw tx・ログ・status はコミット対象外。

### status は「最後の結果」（2026-11-25）

- `.tmp/auto_shoot_status.json` は `SWIM`/`READY` だけでなく **`REFUSED` / `ERROR` / `FATAL` / `HELD` / `SENT_HELD` / `WOULD_FIRE` / `SHOT` でも上書き**される。拒否の直後に古い SWIM を読むことはない。
- 拒否時は `code` / `message` / `fix` が status に入るので、ログを見なくても次の行動が分かる。
- CLI 不正（exit 2）だけは status を触らない（チェーンにもファイルにも触れない）。
- `ZERO_STATUS_FILE` で出力先を差し替えられる（`--selftest` は一時ファイルを使い、本番 status を壊さない）。
- 門で止まった理由は `blocked: [{ code, message }]` に入り、**不足量まで読める**: `GATE_PROFIT_BELOW_FLOOR`（`net after gas -0.6393% < floor 0.46% (short 1.0993pp)`）/ `GATE_GAP_BELOW_FLOOR`（`gap 0.000739% < floor 0.064% (short 0.063261pp)`）/ `GATE_GAP_NOT_PERSISTENT`（`held 0/2 blocks`）。他に `GATE_NO_CANDIDATE` / `GATE_KEY_MISMATCH` / `GATE_GAS_ABOVE_CAP` / `GATE_GAS_UNPAYABLE` / `GATE_SIM_REVERTED` / `GATE_NOT_APPROVED`。
- `gate.simulation_ok` は未実行なら `null`（blocker として数えない）。実行して revert したときだけ `false` → `GATE_SIM_REVERTED`。

### エラーコード台帳と `--selftest`（2026-11-25）

- 拒否・停止はすべて `ERROR_CODES` のコードを通す（`event` / `code` / `message` / `fix`）。台帳にないコードを投げると `UNREGISTERED_ERROR_CODE` で止まる。
- `node scripts/auto_shoot.js --selftest` が**わざと失敗させて**検証する: `NO_HELD_TX` / `HELD_TX_UNPARSABLE`（壊れた JSON・壊れた raw）/ `HELD_TX_OUT_OF_SCOPE` / `HELD_TX_NONCE_ALREADY_USED` / `HELD_TX_MAX_FEE_BELOW_BASE_FEE`。署名も送信もせず、ダミーは `os.tmpdir()` にだけ書く。
- 同時に台帳を lint する（コード未登録・`cause`/`fix` 欠け・未使用コード）。全部 ok なら exit 0、欠けがあれば `GAP` を出して exit 1。
- この selftest で実際の誤分類を1件修正済み（壊れた JSON が `NO_HELD_TX` になっていた → `HELD_TX_UNPARSABLE`）。

### 門に Ghost Window を追加（2026-11-25）

純益フロア単発では撃たない。**gap ≥ 0.064% が 2 ブロック連続**を必須にした（AND）。

| 門 | 条件 | 出所 |
|---|---|---|
| `profit_above_floor` | gas 後 net ≥ 0.46% | 実測 |
| `ghost_gap_ok` | ベスト経路の V3 spot 乖離 ≥ 0.064% | 実測（`slot0()`） |
| `ghost_persist_ok` | 直前ブロックも同じ経路で ≥ 0.064%（連続 2 ブロック） | 実測 + `.tmp/ghost_gap_history.json` |

- gap は記録済みチケットと同じ `|spotA − spotB| / min × 100`（0.01 / 0.05 / 0.30% の 3 プール、1 ティック 3 回の `slot0()`）。
- 履歴はブロック単位で最大 128 ブロック。**再起動直後は前ブロックが無いので必ず 1 ブロック待つ**（安全側）。
- `--gap-pct` / `--persist-blocks` で上書き可（空白区切りと `=` の両対応）。1 ブロックだけのスパイクでは撃たない。

実測: block 26494999 gap 0.0085% / 26495001 0.0231% / 26495003 0.0090% → `ghost_gap_ok: false`。
現在の乖離は 0.001〜0.06% を行き来しており、0.064% は滅多に来ない水準。

### 実弾実績（プローブ）

| 項目 | 値 |
|---|---|
| hash | `0xe00c7582fd183fc8629ef51ee421b73d2b3f9f8c6d297eb381e280e1d2b4fe69` |
| nonce | 108 → 109 |
| 状態 | **pending を確認**（`blockNumber: null`）→ block 26494924 で検出 |
| 結果 | `0x0` revert（`insufficient repayment`）/ gas used 361,624 |
| fee | 0.0000293849 ETH（≈$0.05）|
| 残高 | 0.0008707 → 0.0008413 ETH |

＝ 署名 → ブロードキャスト → **俺の tx として pending** → レシート、まで実チェーンで通った。
保留が見えるのは 1 ブロック（≈12 秒）。それ以上メンプールに留めるには maxFee を base fee 未満にする必要があるが、主要 RPC は `max fee per gas less than block base fee` で拒否する。

注意: `.env.local` の値は引用符付き（`"0x…"`）なので、`df_wallet` は 1 層剥がしてから使う。鍵はログにもファイルにも出していない。

### 保管モード（`--hold` / `--send`）— 2026-11-25

- `--hold`: 門（approved AND verified）が閉じた瞬間に**署名だけ**して、raw tx を `.tmp/hold/hold_<block>_n<nonce>.json`（mode 600）+ `latest.json` に書き、**ブロードキャストせず終了**。
- `--send [file]`: `latest.json`（または指定ファイル）を送信。送信前に chain 1 / to=コントラクト / from=承認ウォレット / account nonce 一致 / maxFee ≥ base fee を検査し、どれか欠けたら `REFUSED` + 理由。
- `maxFee` は **`--cap-gwei`（既定 2 gwei）を上限として使う**。上限は値段ではないので実効手数料は従来どおり base+tip。保留が死ぬ条件は「gas が cap を超える」「nonce が使用済み」の2つだけ。
- 署名経路の実測（broadcast なし）: nonce 109 / type 2 / raw 228 chars / self-check true。
- 現状は全候補が `profit_above_floor: false`（1W v3-500-100 で net −0.637% @ 0.0588 gwei）なので、`--hold` はまだ何も保管しない。

---

## MEV 経路: Flashbots bundle（`--bundle` / `--fire`）— 2026-11-26

ガス残が少ない（≈0.00077 ETH）前提で、射撃は **Flashbots relay 経由の bundle** に切り替えた。revert する bundle は builders に取り込まれない＝失敗時のガス消費 0。

- relay: `FLASHBOTS_RELAY`（既定 `https://relay.flashbots.net`）。`relayCall()` は body の `keccak256` を **hex 文字列として** `signMessage`（生 32 バイト署名は 403 `invalid flashbots signature` で拒否）。
- フロー: `eth_callBundle` 事前 sim → `BUNDLE_WOULD_REVERT` 判定 → `eth_sendBundle` を +1/+2/+3 ブロックに送信 → 14×2.5s の receipt ポーリング。取り込まれなければタイムアウト（ガス消費 0）。
- relay は revert を `error` ではなく `revert: "0x"` で返す。判定は `first.error || first.revert !== undefined`。
- `--fire <bundle|mempool>` を追加、既定は `bundle`。LIVE の門通過後は bundle で射撃。`--bundle` 単独モードでも同じ経路。
- bundle 失敗時は即終了せず次の tick で再試行、10 回連続で `FATAL`（`BUNDLE_RETRY_MAX`）。
- gasLimit は `eth_estimateGas` + 45% ヘッドルーム（fallback は実測ベース 1W 250,200 / 10W 420,000 に同 45%）。
- revert ログは ABI 理由文字列にデコード（`revertReason()`）、生 calldata は非出力。
- `prove()` の終端イベントは `proveRecord()` 経由で `mode: PROVE` 付き `logFinal`。
- 新規エラーコード: `BUNDLE_RELAY_UNREACHABLE` / `BUNDLE_RELAY_REJECTED` / `BUNDLE_WOULD_REVERT`。
- `--selftest` = `SELFTEST OK` exit 0（codes registered=27 raised=9）。
- bundle 経路の **landed** 成功は、利益機会（gap ≥0.064% を 2 ブロック持続、net ≥+0.46%）が発生しない限り verified できない。現在の市場では一度も発生していない（最大 gap 0.0563%）。
- 残高 0.000772 ETH（≈$2.6）で、prove 相当 1 発、1W arb 約 37 発分。
- 実測 prove: tx `0xa3f003c069b6341d75863bd3a55c3973ac94dda0b9038d8046dbe7e7fffc93b3`、block 26495660、status 0x0 revert、gasUsed 396,650、fee 0.000032476 ETH、nonce 110→111。
- force-verify: relay 断で 9× RETRY → 10 回目 FATAL (exit 1)；relay 正常 `--once` で `SHOT_BUNDLE` + 3× `BUNDLE_SENT` + watchBundle タイムアウト（取り込み 0）。

### builder への tip（2026-11-26 追加）— `--tip-pct` / `--tip-max-gwei`

bundle 経路の弱点は tip だった。以前は `maxPriorityFeePerGas = 0.01 gwei` 固定＝ 1W で ≈0.0000025 ETH。builder にとって取り込む理由がゼロなので、**正しくても着弾しない**構造だった。

- tip = `profit × --tip-pct`（既定 25%）÷ gasUsed。`--tip-max-gwei`（既定 5 gwei）で上限。
- tip は **着弾した時だけ** 支払われる（revert bundle は取り込まれない）ので、失敗時に増えるコストは 0。
- 残高の 1/2 を超える tip は付けない（`clamped_by_balance`）。今の残高 0.00067 ETH / 362,790 gas だと上限 ≈0.71 gwei＝ market の約 7 倍。
- **フロアは tip 込みで判定**する（`net_after_gas = net − (base + tip) × gas`）。25% tip なら発火には `net_pre ≥ 0.46 / 0.75 ≈ 0.613%` が必要。tip でフロアを潜る撃ち方は構造的に起きない。
- `--cap-gwei` は **base fee の上限**のまま。tip は利益の分配なので cap では縛らず、`--tip-max-gwei` と残高とフロアで縛る。
- `maxFeePerGas = base × 2 + tip`。status に `gas_offered_gwei` と `tip{tip_gwei,max_fee_gwei,tip_eth,tip_pct_of_profit}` が出る。

実測（`bundleFee()`、base 0.1083 gwei / 362,790 gas）:

| 状況 | tip | 実効 gas | 備考 |
|---|---|---|---|
| net −0.63%（今） | 0.010 gwei | 0.118 gwei | 利益 0 なので床の PRIO_WEI |
| net +0.50% / 残高 0.00067 ETH | 0.709 gwei | 0.818 gwei | 残高クランプ |
| net +0.50% / 残高 1 ETH | 3.45 gwei | 3.55 gwei | 25% ルールそのまま |
| net +5% / 残高 1 ETH | 5.00 gwei | 5.11 gwei | `--tip-max-gwei` で停止 |

## 発火の合図（2026-11-26 追加）

- 「fire」と言われても **prove か bundle かを先に確認する**。prove は REVERT 前提でも 1 発 ≈0.0001 ETH を消費する実弾。勝手に撃たない。
- フロア（`--min-net 0.46`）と GHOST ゲート（`--gap-pct 0.064` / `--persist-blocks 2`）を下げての強制発火は明示指示がある時だけ。
- 手動 prove 実績: tx `0xb0bef22703673453a813b953b6ef4367470fd65ad11197027c21eff51d7e9b3a`、block 26500824、status 0x0 revert、gasUsed 372,614、fee 0.000100431 ETH、nonce 111→112。残高 0.0007722 → 0.0006718 ETH。
- 手動 prove 実績（2026-11-26 19:27 UTC, リエントランシー確認つき）: tx `0xdd1f8b3652233b0f532c978d6c512784527d1d1656e31d31035f31e90ccaf12d`、block 26501458、status 0x0 revert、gasUsed 360,777、effective 0.0836 gwei、fee 0.000030148 ETH、nonce 112→113。残高 0.0006718 → 0.0006417 ETH。候補は `1W v3-500-100` net −0.59%。

## 自分の資金（フラッシュローン無し）での比較 — 2026-11-26

Aave の premium 0.05% を払わない代わりに元本を先に用意する方式。価格は買い 0.05% → 売り 0.01%（QuoterV2 実測, block 26501470, base 0.0609 gwei）。

| size (WETH) | USDC out | WETH back | flash 0.05% net | 自分の資金 net | gas が元本に占める割合 |
|---|---|---|---|---|---|
| 0.0006（今の残高相当） | 1.02 | 0.000600 | −0.123% | −0.073% | **3.684%** |
| 1 | 1,700.57 | 0.999020 | −0.148% | −0.098% | 0.002% |
| 10 | 17,004.16 | 9.967467 | −0.375% | −0.325% | 0.000% |
| 100 | 169,808.79 | 97.413820 | −2.635% | −2.586% | 0.000% |
| 1,000 | 1,651,479.57 | 788.967943 | −21.143% | −21.103% | 0.000% |
| 3,000 | 4,432,751.32 | 1,722.617648 | −42.608% | −42.579% | 0.000% |
| 10,000 | 6,937,782.56 | 1,907.848247 | −80.931% | −80.922% | 0.000% |

- 自分の資金にすると **全部の size で +0.05pp 改善するだけ**（premium 分）。全 size でマイナスは変わらない。
- プール残高: 0.01% = 2,015.76 WETH / 0.05% = 33,223.34 WETH / 0.30% = 16,834.02 WETH。**1万 WETH は売り側 0.01% プール（2,015 WETH）に入らず −80.9%**。大きくするほど負けが増える。
- 保有: wallet ETH 0.0006417 / WETH 0 / USDC 0.000010 / contract 0。今の残高ではガスだけで元本の 3.7% を食う。
- 構造上の床: 往復 LP fee が **0.06%**（0.05 + 0.01）、実 gap 0.02〜0.06%。**元本を自分のものにしても fee の床は消えない**。

## ライブ採点 — 実チェーン30ブロック（2026-11-26 20:00 UTC, block 26501580-26501619）

シミュの LIVE FEED と同じ式（売りは高いプール / 買い戻しは安いプール、QuoterV2 実見積、premium 0.05%、gas $0.20）で直近ブロックを採点。

| 指標 | 実測 |
|---|---|
| 生の gap（売値/買値 − 1） | 0.087% 〜 **0.288%**（30/30 ブロックで 0.064% 超え） |
| 実行 net 1 WETH | −0.48% 〜 **−0.111%** |
| 実行 net 10 WETH | −0.47% 〜 −0.19% |
| net ≥ 0.46% のブロック | **0 / 30** |

- 最良ルートは常に `0.01%→0.30%` または `0.05%→0.30%`。**0.30% プールが常時 0.14〜0.20% 安い**が、売り 0.01/0.05% + 買い 0.30% の fee 0.31〜0.35% が gap を食い切る。
- つまり GHOST ゲート（gap ≥ 0.064%）はほぼ常時開いているのに、**利益ゲートは一度も開かない**。ボトルネックは gap の有無ではなく「gap があるルートの fee が高い」こと。
- 0.30% プールを使わない 0.05%→0.01%（fee 0.06%）は gap が 0.01〜0.05% しかなく、こちらも負ける。

## リエントランシー所見（2026-11-26）

- revert の原因はリエントランシーではない。同じ候補の読み取り専用 `eth_call`（block 26501447）は **`Too little received`**（V3 router の `amountOutMinimum` 割れ）。売りレッグ 0.99442 WETH < 返済要求 1.0005 WETH。
- `FlashArbReceiver` にガードは無いが、守る状態変数も無い。入口 `flashArb` は owner のみ、コールバックは `msg.sender == aavePool` かつ `initiator == address(this)`。第三者が Aave で receiver を指定しても initiator が攻撃者になるので通らない。
- **`nonReentrant` を足すと壊れる**: `executeOperation` は `flashLoanSimple` の内部から再入して呼ばれる設計なので、`flashArb` と両方に付けると必ず revert する。
- 多段フラッシュローン（再入で compound）を足しても、足りない 0.6pp（手数料 0.06% + スプレッド）は埋まらない。
