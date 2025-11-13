/***  *****  設定  *****  ***/
const LINE_ACCESS_TOKEN = PropertiesService.getScriptProperties().getProperty('LINE_ACCESS_TOKEN');
const GROQ_APIKEY       = PropertiesService.getScriptProperties().getProperty('GROQ_APIKEY');

/***  *****  本体  *****  ***/
function doPost(e) {
  // --- 1. 必要なキーが設定されているか ---
  if (!GROQ_APIKEY || !LINE_ACCESS_TOKEN) {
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

        // --- 5. テキストがある → GROQ に問い合わせ ---
        const groqResult = askGroq(userMessage, GROQ_APIKEY);
        if (!groqResult.success) throw new Error(groqResult.error);

        // --- 6. 取得した回答を LINE に返信 ---
        const lineResult = lineReplyText(replyToken, groqResult.answer, LINE_ACCESS_TOKEN);
        if (!lineResult.success) throw new Error(lineResult.error);
        break; // case 'text' の処理を終了
      }

      // ▼▼▼ 画像メッセージの場合 ▼▼▼
      case 'image': {
        const messageId = event.message.id;
        
        // LINEから画像を取得
        const imageResult = getLineImageAsDataUrl(messageId, LINE_ACCESS_TOKEN);
        if (!imageResult.success) throw new Error(imageResult.error);
        
        // 画像付きでGroqに問い合わせ
        const groqResult = askGroq('この画像について説明してください。', GROQ_APIKEY, imageResult.dataUrl);
        if (!groqResult.success) throw new Error(groqResult.error);
        
        // LINEに返信
        const replyResult = lineReplyText(replyToken, groqResult.answer, LINE_ACCESS_TOKEN);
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
    // --- 7. エラーログ & クライアントへエラーレスポンス ---
    Logger.log('ERROR: %s', err.toString());
    Logger.log(err.stack);
    return ContentService
      .createTextOutput(JSON.stringify({ error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}