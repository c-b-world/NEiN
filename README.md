-----
# NEiN防災
その一秒を、未来を守る力に。

災害は、予告なく日常を変える。
だからこそ、私たちは情報の可能性を追求する。

NEiN防災は、地震・津波を基本とする自然災害に関する情報を、迅速かつ直感的に届けることを目指す次世代型防災情報プラットフォームです。

膨大な観測情報を集約し、複雑な情報を可視化することで、災害発生時における状況把握と的確な判断を支援します。

迅速性、視認性、信頼性。
そのすべてを追求し、情報と人命をつなぐ新たな防災基盤の構築を目指します。

私たちは、災害そのものを止めることはできない。
しかし、情報によって、その先の未来を変えることはできる。

**情報を、力に。技術を、命のために。**

*NEiN — Beyond the Limits of Disaster Intelligence.*

-----

---

## 開発

```bash
bun install --frozen-lockfile
bun run dev     # 開発サーバー
bun run lint    # 型チェック (tsc --noEmit)
bun run test    # ユニットテスト (bun test src/utils)
bun run build   # 本番ビルド
```

- 公開サイト: https://c-b-world.github.io/NEiN/
- 画面はハッシュで共有できます（例: `#/tsunami`, `#/weather`, `#/quake`）。
- PWA対応: ホーム画面に追加でき、オフラインでもアプリシェルと防災ガイドを開けます。
  ただしライブの災害情報（気象庁・P2P地震情報など）はキャッシュせず、オフライン時は
  画面上の警告バナーで最新でない可能性を明示します。
- 津波情報は気象庁の有効期限（ValidDateTime）・解除・取消を判定し、期限切れの
  予報を「発表中」として表示しません。

## Androidアプリ（Capacitor）

同じReactビルドをCapacitorで包んだAndroidアプリが `android/` にあります。
アプリIDは `jp.idio.nein`、表示名は「NEiN防災」です。

```bash
bun install
bun run build:android   # Webビルド（base=./）+ アイコン等の生成 + cap sync
bun run android:open    # Android Studioで開く
```

- アイコン・スプラッシュ・Gradle wrapperなどのバイナリは、リポジトリを
  テキストのみで更新できるようbase64で保持し、`scripts/generate-icons.mjs`
  がビルド時に展開します（生成物はgitignore対象）。Android Studioで開く前に
  必ず一度 `bun run build:android` を実行してください。
- リリースビルドはAndroid Studioの「Generate Signed App Bundle」から。
  署名鍵（keystore）は絶対にコミットしないでください（gitignore済み）。
- 緊急地震速報のバックグラウンド通知（FCMプッシュ）は未実装です。
  アプリ起動中はWeb版と同じWebSocket受信で動作します。
