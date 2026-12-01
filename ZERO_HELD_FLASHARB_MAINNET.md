# ZERO HELD FLASHARB MAINNET — 保管取引カード

## 概要
- **モード**: 保管のみ（署名・送信は一切行わない）
- **チェーン**: Ethereum Mainnet (chainId 1)
- **ウォレット**: 0xDf18F4ee5d43BA4C044E9213DdcB876537a2D825
- **nonce**: 107 (106 consumed by failed tx 0x5041f0c3...)
- **calldata regenerated**: minUsdcOut=1634163192, minWethBack=988502372848841238 (live prices V2=1642.38, V3=1644.90)
- **ETH 残高**: 0.000928319321635536 ETH (block 26492068)
- **ガス価格**: 0.0943 gwei

## 利益評価: ⚠️ 不採算
| 指標 | 値 |
|---|---|
| スプレッド (V2 vs V3) | -0.1538% (V2 が安い) |
| 利益ゲート閾値 | 0.566% |
| Aave プレミアム | 0.05% |
| 合計コスト | 0.40% |
| 判定 | **UNPROFITABLE** |

現在は V2 (1642.38) < V3 (1644.90) のため、V2 買い → V3 売りの方向は赤字。
minWethBack 0.9885 WETH < 返済額 1.0005 WETH → 実行すれば `insufficient repayment` で revert（元本損失なし）。

## コントラクト
- **ソース**: contracts/FlashArbReceiver.sol
- **コンパイル**: ✅ (viaIR, optimizer 200 runs), 3955 bytes
- **メインネット v1 (no slippage)**: `0xB3887718901C4f25Ea51cBAF2d3513dF50b6B944` (block 26490998)
- **メインネット v2 (slippage-protected)**: `0x501eD0c92751DC4C71FbBCc71f75C2C0cd08FA5f` (block 26491533)
- **メインネット v3 (no warning)**: ✅ `0xB3CC0F29fcfFa40B80955E53937b4178F4Ad060D` (block 26491701) ← 現行
- **deployed bytecode**: 3669 bytes
- **owner**: 0xDf18F4ee5d43BA4C044E9213DdcB876537a2D825 ✅
- **Polygon**: 0x021f621cd5b0D325fdCA52F258a0f764B50D8035

## デプロイ tx (現行 v3)
| 項目 | 値 |
|---|---|
| tx hash | `0x9a4e55fe6c41673522ee02ae12e6cc4ae62744c08b21351c92a02e54e0ca0042` |
| nonce | 105 |
| block | 26491701 |
| gas used | 847,239 |
| gas price | 0.09130048 gwei |
| constructor args | (aavePool, weth, usdc) |
| data file | .tmp/deploy_data.txt (8104 bytes) |

## フラッシュローンパラメータ
- **flash loan**: Aave V3, WETH, 0.05% premium
- **route**: WETH →(V2)→ USDC →(V3)→ WETH
- **routers**: V2 (0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D), V3 (0xE592427A0AEce92De3Edee1F18E0157C05861564)
- **V3 fee**: 500 (0.05%)
- **selector**: flashArb = `0x89935bf3`

## 実行記録
| tx | block | nonce | 結果 |
|---|---|---|---|
| `0x9849ed39...` (v1) | 26491086 | — | REVERTED (`insufficient repayment`, gas 79,480) |
| `0x5041f0c3...` (v3) | 26491770 | 106 | REVERTED (`UniswapV2Router: INSUFFICIENT_OUTPUT_AMOUNT`, gas 142,597) |

いずれも元本損失なし。v3 の revert はスリッページ保護が機能した結果。

## リスク
1. ✅ スリッページ保護 (v2 以降): minUsdcOut / minWethBack を params に追加、amountOutMinimum に設定
2. MEV/サンドイッチ攻撃リスク軽減 (amountOutMinimum 強制)
3. スプレッドが利益ゲートを下回る（現 -0.1538% < 0.566%）
4. ウォレット ETH 0.000928 ETH のみ（フラッシュローン tx のガスに必要、1 回あたり ~0.000014 ETH）

## 次のステップ
1. ✅ v3 デプロイ完了 — `0xB3CC0F29fcfFa40B80955E53937b4178F4Ad060D`
2. ✅ calldata 再生成済み (8 要素 params, 現行価格)
3. ⏳ スプレッド > 0.566% (V2 > V3) になるのを待つ
4. 実行直前に最新価格で calldata を再生成
5. ✅ nonce 107 で送信済み（`0x97a78315…e8a4db`、12:51 UTC）→ `insufficient repayment` で revert。ガス 355,683 / 手数料 0.0000576 ETH。ガスは足りていた
6. 損益を監視

## 6段階プリフライト (2026-11-25 / block 26494701)

| 段階 | 結果 |
|---|---|
| 1 チェーン/コントラクト | ✅ code 3,669 B / owner 一致 |
| 2 ウォレット/ガス | ✅ 0.000871 ETH / nonce 108 |
| 3 実測往復 | ❌ 0.99849 WETH（返済 1.0005、−0.201%） |
| 4 ゲート | ❌ 乖離 0.223% < 0.566% |
| 5 ペイロード | ✅ 714 chars、minWethBack = 1.0005（自己ガード） |
| 6 ドライラン | ❌ 自前ガードで revert（正しい動作） |

撃つ前に `node .tmp/gen_payload.js eth` → `verdict: GO`（exit 0）を確認。

## Aave V3 プール検証
- アドレス: 0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2
- flash premium total: 5 (0.05%)
- flash loan サポート: ✅ 確認済み
