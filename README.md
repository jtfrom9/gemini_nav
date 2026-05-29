# Gemini Conversation Navigator

Google の [Gemini](https://gemini.google.com/) Web UI に、会話のナビゲーションリストを追加する Chrome 拡張機能（Manifest V3）です。

長い会話のやり取りを一覧で見渡し、任意の発言へワンクリックでジャンプできます。

## 機能

- **会話ターンの自動検出** — ユーザーの質問（Q）と Gemini の回答（A）を DOM から抽出。複数のセレクタ戦略とヒューリスティックなフォールバックにより、UI 変更にも比較的強い構成
- **サイドパネル表示** — 各発言の冒頭テキストを `Q1 / A1 / Q2 ...` と番号付きで一覧表示
- **クリックでジャンプ** — リスト項目をクリックすると該当箇所へスムーズスクロール＋一時ハイライト
- **フィルタ** — 「Q（自分）」「A（Gemini）」のチェックボックスで表示を切り替え
- **スクロール追従** — 現在表示中のターンをリスト上でアクティブ表示
- **動的更新** — `MutationObserver` で新規メッセージや SPA のページ遷移を検知して自動更新

外部通信や特別な権限は使用しません（`permissions` は空）。すべてローカルで完結します。

## インストール

開発版（未パッケージ）として読み込みます。

1. このリポジトリをクローン、またはダウンロードします
   ```sh
   git clone https://github.com/jtfrom9/gemini_tag.git
   ```
2. Chrome で `chrome://extensions` を開きます
3. 右上の **デベロッパーモード** を ON にします
4. **パッケージ化されていない拡張機能を読み込む** をクリックし、このフォルダを選択します
5. [Gemini](https://gemini.google.com/) を開くと、右側に「Nav」ボタンとナビゲーションパネルが表示されます

## ファイル構成

| ファイル | 役割 |
|---|---|
| `manifest.json` | 拡張機能の定義。Gemini のページにのみ content script を注入 |
| `content.js` | 本体ロジック（会話検出・UI・スクロール追従など） |
| `styles.css` | ナビゲーションパネルのスタイル |

## 注意

Gemini の Web UI の DOM 構造が変更されると、会話の検出セレクタの更新が必要になる場合があります（`content.js` の `SELECTORS` および `findConversationTurns()`）。

## ライセンス

[MIT License](LICENSE)
