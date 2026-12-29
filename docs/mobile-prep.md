# 終わりなき深淵　アプリ組み込みメモ

この一式は iOS と Android の既存プロジェクトに渡すゲーム部分です。ストアへの提出、ネイティブの署名、課金の開始は行いません。

## ギルドの公開時期

初回リリースはホームに「ギルド・実装予定」と表示します。日時による自動開放はありません。Web の開発版（`?build=dev`）は専用セーブで試せます。アプリの素材一式にはこの開発切り替えがありません。

開放時は `js/guild.js` の `GUILD_RELEASED` を true にし、index.html の該当バージョンを更新して `node tools/integrity.cjs --write` を実行します。Web 版を更新し、同梱アプリは素材一式を再作成してアプリのアップデートに含めます。開放前・後の表示と既存の進行が維持されることを確認してください。

## 作成と接続

- 効果音の変換に FFmpeg を使用します。PATH または `FFMPEG_PATH` にある実行ファイルを使い、見つからない場合は Python の `imageio_ffmpeg` を使います。アプリには変換済みの `www/audio/dungeon.bin` と予備の MP3 が含まれます。既存のアプリを更新する際は www 一式を入れ替え、設定の「効果音を試す」で再生を確認できます。

- リポジトリのルートで `node tools/mobile.cjs` を実行すると、隣の preview 内に日時別のフォルダができます。www が同梱対象で、sha256.json は照合用です。開発用の無限資源と外部フォント、外部からの代替スクリプト読み込みは無効です。音声・音楽の配信権、画像素材、窓口の受信可否は提出担当者が最終確認してください。
- www/index.html を起点に縦画面で読み込みます。永続的なサイトデータ領域、Web Crypto、Canvas、Web Audio、画像と音声の相対パスの読み込みに対応した固定の安全なオリジンを使用します。アプリ更新時も保存領域とオリジンを維持します。外部ページにネイティブの購入機能を渡さず、サポートとメールのリンクが開くことを確認します。
- 現在の共有サーバーは Web 版の https://shogokoko3.github.io のみを受け付けます。ローカル同梱版は単独プレイの検証に使用してください。ネイティブの接続元が確定したら、ステージングでそのオリジンだけをサーバーの許可リストと応答ヘッダーに追加し、連携、復元、削除、通信断、別端末との競合を再検証します。ワイルドカードや null は許可しません。
- Web 版の設定と連携コードは別アプリの保存領域には自動移行されません。旧端末でクラウドの同期完了を確認し、新端末で復元します。コードをログ、計測、問い合わせ本文に残さないでください。

## 購入と復元

現在の Web 版と同梱素材ではスキル自動発動が無料で、購入ボタンは非表示です。仮の照合先は既存コードの `owarinaki.auto_skill` です。ストアの商品IDが別の場合は照合先を合わせます。

アプリ側で `window.AbyssStore` に次の非同期メソッドを起動前に実装します。

| メソッド | 処理 |
|---|---|
| purchase(productId) | 購入画面を表示。保留なら pending、取消なら cancelled を true で返します |
| restore(productId) | 本人が復元を押した場合にストアの購入歴を再取得します |
| getVerifiedPurchase(productId) | 有効な購入権を確認し、未購入時は null を返します |

検証済みの買い切り権だけが次の形になります。

```json
{"productId":"owarinaki.auto_skill","type":"non_consumable","verified":true,"active":true,"revoked":false}
```

購入・復元の戻り値だけで解放しません。ネイティブ側でストアの正規取引、対象アプリ・商品、返金や取消を検証し、権利の変化を `abyss-purchase-changed` イベントで通知します。再照会後に画面が更新されます。テスト用のストア環境で新規購入、保留、取り消し、復元、二重押し、再インストール、返金、圏外を確認し、販売開始時にのみ自動発動の販売フラグを切り替えます。秘密鍵は同梱しません。

## 確認項目

- iOS と Android の小型・大型実機で縦画面の上下余白、通知、音声割り込み、消音、バックグラウンド復帰、30分以上の連続戦闘と省電力設定を確認。
- 神鋳装備を持ち込み、進化選択中、ボス戦、宝箱開封中に中断。再起動、端末間復元、帰還・戦闘不能で報酬と装備の二重計上がないことを確認。
- 設定から利用規約・プライバシー・お問い合わせ・削除へ移動。テスト ID で通報、ブロック、個人取引の返却、削除を確認。通報の確認担当と対応手順、データ保持期間、運営者の表記、ストア申告内容は公開前に確定。
- 共有サーバーで取引対象と残高、再送、異常な持ち込み量を検査します。オフラインの成績をすべてサーバー上で再計算する仕組みはありません。通報は送信者の記録内の reports に保存されます。運営用 DB の権限を持つ担当者が確認します。

## 参照先

[ゲーム](https://shogokoko3.github.io/owarinaki-shinsou/) ・ [プライバシー](https://shogokoko3.github.io/owarinaki-shinsou/support.html#privacy) ・ [削除依頼](https://shogokoko3.github.io/owarinaki-shinsou/support.html#delete) ・ [サポート](https://shogokoko3.github.io/owarinaki-shinsou/support.html#contact)

[Apple 審査ガイドライン](https://developer.apple.com/jp/app-store/review/guidelines/) ・ [Apple アカウント削除](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion) ・ [Google Play アカウント削除](https://support.google.com/googleplay/android-developer/answer/13327111?hl=ja) ・ [Google Play ユーザー生成コンテンツ](https://support.google.com/googleplay/android-developer/answer/9876937?hl=ja) ・ [StoreKit](https://developer.apple.com/documentation/storekit/appstore/sync%28%29) ・ [Google Play Billing](https://developer.android.com/google/play/billing/integrate?hl=ja)
