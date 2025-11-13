/***  *****  設定  *****  ***/
const LINE_ACCESS_TOKEN = PropertiesService.getScriptProperties().getProperty('LINE_ACCESS_TOKEN');
const GEMINI_API_KEY    = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');

/***  *****  本体  *****  ***/
function doPost(e) {
  // --- 1. 必要なキーが設定されているか ---
  if (!GEMINI_API_KEY || !LINE_ACCESS_TOKEN) {
    throw new Error('APIキーが設定されていません。スクリプトプロパティを確認してください。');
  }

  try {
    // --- 2. LINE からのリクエスト解析 ---
    const payload = JSON.parse(e.postData.contents);
    const event   = payload.events && payload.events[0];
    if (!event) throw new Error('event が取得できません');

    // フォローイベントなど、メッセージを含まないイベントはここで処理を終了
    if (!event.message) {
      Logger.log('メッセージオブジェクトがないイベントのためスキップします。');
      return ContentService.createTextOutput(JSON.stringify({ content: "ok (non-message event)" })).setMimeType(ContentService.MimeType.JSON);
    }

    const replyToken  = event.replyToken;
    const messageType = event.message.type; // ★★★ メッセージのタイプを取得 ★★★

    // --- 3. グループでメンション以外は無視 (画像は除く) ---
    const isGroup = event.source && event.source.type === 'group';
    const isMentioned = event.message.mention && 
                       event.message.mention.mentionees && 
                       event.message.mention.mentionees.some(m => m.isSelf);
    
    if (isGroup && !isMentioned && messageType !== 'image') {
      Logger.log('グループでメンションされていないため返信をスキップします。');
      return ContentService.createTextOutput(JSON.stringify({ content: "ok (not mentioned)" })).setMimeType(ContentService.MimeType.JSON);
    }

    // --- 4. メッセージタイプによる処理の分岐 ---
    switch (messageType) {
      // ▼▼▼ テキストメッセージの場合 ▼▼▼
      case 'text': {
        const userMessage = event.message.text;

        // --- 5. Gemini で画像を生成 ---
        const geminiResult = generateImageWithGemini(userMessage, GEMINI_API_KEY);
        if (!geminiResult.success) {
          lineReplyText(replyToken, `エラー: ${geminiResult.error}`, LINE_ACCESS_TOKEN);
          throw new Error(geminiResult.error);
        }

        // --- 6. 生成した画像を LINE に返信 ---
        const lineResult = lineReplyImage(replyToken, geminiResult.base64Data, geminiResult.mimeType, LINE_ACCESS_TOKEN);
        if (!lineResult.success) {
          lineReplyText(replyToken, `エラー: ${lineResult.error}`, LINE_ACCESS_TOKEN);
          throw new Error(lineResult.error);
        }
        break; // case 'text' の処理を終了
      }

      // ▼▼▼ 画像メッセージの場合 ▼▼▼
      case 'image': {
        const replyResult = lineReplyText(replyToken, '画像には対応していません。テキストで画像生成のプロンプトを送ってください。', LINE_ACCESS_TOKEN);
        if (!replyResult.success) throw new Error(replyResult.error);
        break; // case 'image' の処理を終了
      }

      // ▼▼▼ スタンプメッセージの場合 ▼▼▼
      case 'sticker': {
        const replyResult = lineReplyText(replyToken, 'スタンプには対応していません。', LINE_ACCESS_TOKEN);
        if (!replyResult.success) throw new Error(replyResult.error);
        break; // case 'sticker' の処理を終了
      }

      // ▼▼▼ 上記以外のメッセージの場合(動画、音声など) ▼▼▼
      default: {
        const replyResult = lineReplyText(replyToken, 'テキストメッセージのみ対応しています。', LINE_ACCESS_TOKEN);
        if (!replyResult.success) throw new Error(replyResult.error);
        break; // default の処理を終了
      }
    }

    // --- 6. 正常終了 ---
    return ContentService
      .createTextOutput(JSON.stringify({ content: "post ok" }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    // --- 7. エラーをLINEメッセージとして返信 & ログ出力 ---
    Logger.log('ERROR: %s', err.toString());
    Logger.log(err.stack);
    
    // replyTokenが取得できている場合はLINEにエラーメッセージを送信
    try {
      if (e && e.postData && e.postData.contents) {
        const payload = JSON.parse(e.postData.contents);
        const event = payload.events && payload.events[0];
        if (event && event.replyToken) {
          lineReplyText(event.replyToken, `エラーが発生しました:\n${err.message}`, LINE_ACCESS_TOKEN);
        }
      }
    } catch (replyErr) {
      Logger.log('Failed to send error message to LINE: %s', replyErr.toString());
    }
    
    return ContentService
      .createTextOutput(JSON.stringify({ error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}