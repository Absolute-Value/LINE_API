/**
 * LINE にテキストメッセージを返信する
 *
 * @param {string} replyToken   イベントごとに付与される返信トークン
 * @param {string} text         返信したい文字列
 * @param {string} accessToken  LINE のチャネルアクセストークン
 * @returns {Object}            { success:true } か  { success:false, error:Message }
 */
function lineReplyText(replyToken, text, accessToken) {
  const payload = {
    replyToken: replyToken,
    messages: [{ type: "text", text: text }],
  };

  const options = {
    method: "post",
    muteHttpExceptions: true,
    contentType: "application/json; charset=UTF-8",
    headers: { Authorization: "Bearer " + accessToken },
    payload: JSON.stringify(payload),
  };

  try {
    const res   = UrlFetchApp.fetch("https://api.line.me/v2/bot/message/reply", options);
    const code  = res.getResponseCode();

    if (code !== 200) {
      const msg = `LINE reply error ${code} : ${res.getContentText()}`;
      Logger.log(msg);
      return { success: false, error: msg };
    }

    return { success: true };
  } catch (e) {
    const msg = `LINE reply exception: ${e}`;
    Logger.log(msg);
    return { success: false, error: msg };
  }
}

/**
 * GROQ にテキストプロンプトを投げて返答を取得する
 *
 * @param {string} prompt      ユーザーから受け取った文字列
 * @param {string} apiKey      GROQ の API キー
 * @param {string} imageDataUrl (オプション) 画像のData URL
 * @returns {Object}           { success:true, answer:string } か  { success:false, error:Message }
 */
function askGroq(prompt, apiKey, imageDataUrl = null) {
  // メッセージコンテンツの構築
  let content;
  if (imageDataUrl) {
    // 画像がある場合は配列形式で送信
    content = [
      { type: "text", text: prompt },
      {
        type: "image_url",
        image_url: {
          url: imageDataUrl
        }
      }
    ];
  } else {
    // テキストのみの場合
    content = prompt;
  }

  const request = {
    method: "post",
    muteHttpExceptions: true,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + apiKey,
    },
    payload: JSON.stringify({
      model: imageDataUrl ? "meta-llama/llama-4-maverick-17b-128e-instruct" : "groq/compound",
      messages: [
        { role: "system", content: "マークダウン形式ではなく、プレーンテキスト形式でも読みやすいように応答してください。" },
        { role: "user", content: content }
      ],
    }),
  };

  try {
    const res  = UrlFetchApp.fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      request
    );
    const code = res.getResponseCode();

    if (code !== 200) {
      const msg = `GROQ API error ${code} : ${res.getContentText()}`;
      Logger.log(msg);
      return { success: false, error: msg };
    }

    const json   = JSON.parse(res.getContentText());
    const answer = json.choices[0].message.content.trim();
    return { success: true, answer: answer };
  } catch (e) {
    const msg = `GROQ request exception: ${e}`;
    Logger.log(msg);
    return { success: false, error: msg };
  }
}

/**
 * LINE から画像を取得して Base64 エンコードされた Data URL を返す
 *
 * @param {string} messageId   LINEメッセージID
 * @param {string} accessToken LINE のチャネルアクセストークン
 * @returns {Object}           { success:true, dataUrl:string } か  { success:false, error:Message }
 */
function getLineImageAsDataUrl(messageId, accessToken) {
  const url = `https://api-data.line.me/v2/bot/message/${messageId}/content`;
  
  const options = {
    method: "get",
    muteHttpExceptions: true,
    headers: { Authorization: "Bearer " + accessToken },
  };

  try {
    const res = UrlFetchApp.fetch(url, options);
    const code = res.getResponseCode();

    if (code !== 200) {
      const msg = `LINE image fetch error ${code} : ${res.getContentText()}`;
      Logger.log(msg);
      return { success: false, error: msg };
    }

    const imageBlob = res.getBlob();
    const base64Data = Utilities.base64Encode(imageBlob.getBytes());
    const mimeType = imageBlob.getContentType();
    const dataUrl = `data:${mimeType};base64,${base64Data}`;

    return { success: true, dataUrl: dataUrl };
  } catch (e) {
    const msg = `LINE image fetch exception: ${e}`;
    Logger.log(msg);
    return { success: false, error: msg };
  }
}