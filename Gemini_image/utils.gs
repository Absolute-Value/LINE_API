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
 * LINE に画像メッセージを返信する (Base64データから直接送信)
 *
 * @param {string} replyToken   イベントごとに付与される返信トークン
 * @param {string} base64Data   Base64エンコードされた画像データ
 * @param {string} mimeType     画像のMIMEタイプ
 * @param {string} accessToken  LINE のチャネルアクセストークン
 * @returns {Object}            { success:true } か  { success:false, error:Message }
 */
function lineReplyImage(replyToken, base64Data, mimeType, accessToken) {
  // imgbbに画像をアップロードして公開URLを取得
  const uploadResult = uploadImageToImgbb(base64Data, mimeType);
  if (!uploadResult.success) {
    return uploadResult;
  }

  // アップロードした画像のURLを使ってメッセージを送信
  const payload = {
    replyToken: replyToken,
    messages: [{
        type: "image",
        originalContentUrl: uploadResult.imageUrl,
        previewImageUrl: uploadResult.imageUrl
    }],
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
 * 画像データをimgbbにアップロードして公開URLを返す
 *
 * @param {string} base64Data   Base64エンコードされた画像データ
 * @param {string} mimeType     画像のMIMEタイプ
 * @returns {Object}            { success:true, imageUrl:string } か  { success:false, error:Message }
 */
function uploadImageToImgbb(base64Data, mimeType) {
  try {
    // imgbb API key (無料アカウントで取得可能: https://api.imgbb.com/)
    // スクリプトプロパティからAPIキーを取得
    const IMGBB_API_KEY = PropertiesService.getScriptProperties().getProperty('IMGBB_API_KEY');
    
    // imgbbはbase64データをそのまま受け付けます
    const formData = {
      key: IMGBB_API_KEY,
      image: base64Data,
      name: 'generated_image_' + new Date().getTime()
    };
    
    // URLエンコードされた形式でペイロードを構築
    const payload = Object.keys(formData)
      .map(key => encodeURIComponent(key) + '=' + encodeURIComponent(formData[key]))
      .join('&');

    const options = {
      method: "post",
      muteHttpExceptions: true,
      headers: {
        "Content-Type": "application/x-www-form-urlencoded"
      },
      payload: payload
    };

    const res = UrlFetchApp.fetch("https://api.imgbb.com/1/upload", options);
    const code = res.getResponseCode();
    const responseText = res.getContentText();
    
    Logger.log('imgbb response code: ' + code);
    Logger.log('imgbb response: ' + responseText);

    if (code !== 200) {
      const msg = `imgbb upload error ${code} : ${responseText}`;
      Logger.log(msg);
      return { success: false, error: msg };
    }

    const json = JSON.parse(responseText);
    
    if (!json.success || !json.data || !json.data.url) {
      const msg = `imgbb upload failed: ${responseText}`;
      Logger.log(msg);
      return { success: false, error: msg };
    }
    
    Logger.log('Image uploaded to imgbb: ' + json.data.url);
    
    return { 
      success: true, 
      imageUrl: json.data.url,
      responseInfo: JSON.stringify({
        url: json.data.url,
        display_url: json.data.display_url,
        delete_url: json.data.delete_url
      }, null, 2)
    };
  } catch (e) {
    const msg = `imgbb upload exception: ${e}`;
    Logger.log(msg);
    return { success: false, error: msg };
  }
}

/**
 * Gemini で画像を生成する
 *
 * @param {string} prompt      ユーザーから受け取った文字列(画像生成のプロンプト)
 * @param {string} apiKey      Gemini の API キー
 * @returns {Object}           { success:true, imageUrl:string } か  { success:false, error:Message }
 */
function generateImageWithGemini(prompt, apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-preview-image-generation:generateContent`;
  
  const request = {
    method: "post",
    muteHttpExceptions: true,
    headers: {
      "x-goog-api-key": apiKey,
      "Content-Type": "application/json",
    },
    payload: JSON.stringify({
      contents: [{
        parts: [
          { text: prompt }
        ]
      }],
      generationConfig: {
        responseModalities: ["IMAGE", "TEXT"]
      }
    }),
  };

  try {
    const res = UrlFetchApp.fetch(url, request);
    const code = res.getResponseCode();

    if (code !== 200) {
      const msg = `Gemini API error ${code} : ${res.getContentText()}`;
      Logger.log(msg);
      return { success: false, error: msg };
    }

    const json = JSON.parse(res.getContentText());
    
    // デバッグ用にレスポンス全体をログ出力
    Logger.log('Gemini API response: ' + JSON.stringify(json));
    
    // レスポンスから画像データ(base64)を取得
    const candidate = json.candidates && json.candidates[0];
    if (!candidate) {
      const msg = 'Gemini API response has no candidates';
      Logger.log(msg);
      return { success: false, error: msg };
    }

    const parts = candidate.content && candidate.content.parts;
    if (!parts || parts.length === 0) {
      const msg = 'Gemini API response has no parts';
      Logger.log(msg);
      return { success: false, error: msg };
    }

    // inline_dataから画像データを取得
    let imagePart = parts.find(part => part.inline_data);
    
    // inline_dataがない場合、inlineDataもチェック
    if (!imagePart) {
      imagePart = parts.find(part => part.inlineData);
    }
    
    if (!imagePart) {
      const msg = 'Gemini API response has no image data. Parts: ' + JSON.stringify(parts);
      Logger.log(msg);
      return { success: false, error: msg };
    }

    // inline_data または inlineData から取得
    const imageData = imagePart.inline_data || imagePart.inlineData;
    if (!imageData || !imageData.data) {
      const msg = 'Gemini API response image data is invalid';
      Logger.log(msg);
      return { success: false, error: msg };
    }

    const base64Data = imageData.data;
    const mimeType = imageData.mime_type || imageData.mimeType || 'image/png';

    return { success: true, base64Data: base64Data, mimeType: mimeType };
  } catch (e) {
    const msg = `Gemini request exception: ${e}`;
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