# LINE Bot with Google Apps Script

このリポジトリには、Google Apps ScriptとLINE Messaging APIを使用した2つのLINE Botが含まれています。

## プロジェクト一覧

### 1. Gemini Image Bot (`Gemini_image/`)
Gemini APIを使用して、テキストプロンプトから画像を生成するLINE Botです。

**機能:**
- テキストメッセージを受け取り、Gemini APIで画像を生成
- 生成した画像をLINEで返信
- グループチャットではメンション時のみ反応

**必要なAPIキー:**
- `LINE_ACCESS_TOKEN` - LINE Messaging APIのチャネルアクセストークン
- `GEMINI_API_KEY` - Google Gemini APIキー

### 2. Groq Chat Bot (`groq_chat/`)
Groq APIを使用して、テキストチャットおよび画像認識を行うLINE Botです。

**機能:**
- テキストメッセージに対してGroq APIで応答を生成
- 画像を送信すると、その画像について説明
- グループチャットではメンション時のみ反応

**必要なAPIキー:**
- `LINE_ACCESS_TOKEN` - LINE Messaging APIのチャネルアクセストークン
- `GROQ_APIKEY` - Groq APIキー

## セットアップ手順

### 1. LINE Messaging APIの設定

1. [LINE Developers Console](https://developers.line.biz/console/) にアクセス
2. 新しいプロバイダーとMessaging APIチャネルを作成
3. **チャネルアクセストークン**を発行してコピー
4. Webhook設定は後ほど行います

### 2. 必要なAPIキーの取得

#### Gemini Image Botの場合
- [Google AI Studio](https://makersuite.google.com/app/apikey) でGemini APIキーを取得

#### Groq Chat Botの場合
- [Groq Console](https://console.groq.com/) でGroq APIキーを取得

### 3. Google Apps Scriptへのデプロイ

#### 3-1. Google Driveにアップロード

1. 使用したいBot(`Gemini_image`または`groq_chat`)のフォルダを選択
2. [Google Apps Script](https://script.google.com/) にアクセス
3. 「新しいプロジェクト」を作成
4. `main.gs`と`utils.gs`の内容をそれぞれコピー&ペースト
   - デフォルトの`Code.gs`を`main.gs`にリネーム
   - 「＋」ボタンで新しいスクリプトファイルを追加し、`utils.gs`を作成

#### 3-2. スクリプト プロパティの設定

1. プロジェクト設定（⚙️アイコン）を開く
2. 「スクリプト プロパティ」タブを選択
3. 「スクリプト プロパティを追加」をクリックし、以下を設定:

**Gemini Image Botの場合:**
| プロパティ | 値 |
|-----------|-----|
| `LINE_ACCESS_TOKEN` | LINEチャネルアクセストークン |
| `GEMINI_API_KEY` | Gemini APIキー |

**Groq Chat Botの場合:**
| プロパティ | 値 |
|-----------|-----|
| `LINE_ACCESS_TOKEN` | LINEチャネルアクセストークン |
| `GROQ_APIKEY` | Groq APIキー |

#### 3-3. デプロイ

1. 右上の「デプロイ」→「新しいデプロイ」をクリック
2. 種類の選択で「ウェブアプリ」を選択
3. 以下のように設定:
   - **説明**: 任意（例: "Initial deployment"）
   - **次のユーザーとして実行**: 自分
   - **アクセスできるユーザー**: 全員
4. 「デプロイ」をクリック
5. 承認を求められたら、アカウントを選択して許可
6. **ウェブアプリのURL**をコピー（重要！）

### 4. LINE Messaging APIのWebhook設定

1. [LINE Developers Console](https://developers.line.biz/console/) に戻る
2. 作成したチャネルを選択
3. 「Messaging API設定」タブを開く
4. **Webhook URL**に、先ほどコピーしたGoogle Apps ScriptのウェブアプリURLを貼り付け
5. 「Webhookの利用」を**オン**に設定
6. 「検証」ボタンで接続を確認（成功すると表示される）

### 5. 動作確認

1. LINE DevelopersコンソールでQRコードをスキャンし、Botを友だち追加
2. メッセージを送信して動作を確認

## 使用方法

### Gemini Image Bot
テキストメッセージで画像生成のプロンプトを送信すると、Geminiが画像を生成して返信します。

```
ユーザー: 青い空と緑の草原の風景
Bot: [生成された画像を返信]
```

### Groq Chat Bot
- **テキスト**: 質問や会話を送信すると、Groqが応答を返します
- **画像**: 画像を送信すると、その画像について説明します

```
ユーザー: こんにちは
Bot: こんにちは!どうされましたか?

ユーザー: [画像を送信]
Bot: この画像には...という内容が含まれています。
```

## トラブルシューティング

### Botが反応しない場合

1. **Webhook URLが正しく設定されているか確認**
   - LINE DevelopersコンソールでWebhook URLを確認
   - Google Apps Scriptのデプロイ時に新しいURLが発行されていないか確認

2. **スクリプト プロパティの確認**
   - APIキーが正しく設定されているか確認
   - キー名のスペルミスがないか確認

3. **Google Apps Scriptの実行ログを確認**
   - スクリプトエディタで「表示」→「実行数」でエラーログを確認

4. **LINE Webhookの検証**
   - LINE Developersコンソールで「検証」ボタンをクリック
   - エラーが表示される場合は、URLやスクリプトを見直す

### よくあるエラー

- **"APIキーが設定されていません"**: スクリプト プロパティが正しく設定されていません
- **"event が取得できません"**: Webhook URLが正しく設定されていない可能性があります
- **403エラー**: APIキーが無効または制限に達しています

## 注意事項

- APIキーは安全に管理してください（リポジトリにコミットしない）
- Gemini API、Groq APIには利用制限がある場合があります
- Google Apps Scriptには実行時間の制限（最大6分）があります

## 貢献

バグ報告は、GitHubのIssuesでお願いします。
