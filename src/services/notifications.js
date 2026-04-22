const apn = require('node-apn');
const { query } = require('../db');

// APNs провайдер (Apple Push Notification Service)
let provider = null;

const getProvider = () => {
  if (!provider && process.env.APN_KEY_PATH) {
    provider = new apn.Provider({
      token: {
        key:    process.env.APN_KEY_PATH,   // файл .p8 от Apple
        keyId:  process.env.APN_KEY_ID,
        teamId: process.env.APN_TEAM_ID,
      },
      production: process.env.NODE_ENV === 'production',
    });
  }
  return provider;
};

// ── ОТПРАВИТЬ УВЕДОМЛЕНИЕ ПОЛЬЗОВАТЕЛЮ ───────────────────────────────────────
const sendToUser = async (userId, { title, body, data = {} }) => {
  try {
    // Получаем APNs токен устройства из БД
    const { rows } = await query('SELECT apn_token FROM users WHERE id = $1', [userId]);
    const token = rows[0]?.apn_token;

    if (!token) {
      console.log(`No APNs token for user ${userId}`);
      return;
    }

    await sendPush(token, { title, body, data });
  } catch (err) {
    console.error('Push notification error:', err);
    // Не бросаем ошибку — уведомление не критично
  }
};

// ── НИЗКОУРОВНЕВАЯ ОТПРАВКА ───────────────────────────────────────────────────
const sendPush = async (deviceToken, { title, body, data }) => {
  const prov = getProvider();
  if (!prov) {
    console.log('APNs not configured, skipping push:', { title, body });
    return;
  }

  const notification = new apn.Notification();
  notification.alert         = { title, body };
  notification.sound         = 'default';
  notification.badge         = 1;
  notification.payload       = data;
  notification.topic         = process.env.APN_BUNDLE_ID;  // 'cz.taskrush.app'
  notification.expiry        = Math.floor(Date.now() / 1000) + 3600; // 1 час

  const result = await prov.send(notification, deviceToken);

  if (result.failed.length > 0) {
    console.error('Push failed:', result.failed[0].response);
  }
};

// ── СОХРАНИТЬ APNs ТОКЕН ──────────────────────────────────────────────────────
// Вызывается когда приложение регистрируется для уведомлений
const saveDeviceToken = async (userId, token) => {
  await query('UPDATE users SET apn_token = $1 WHERE id = $2', [token, userId]);
};

module.exports = { sendToUser, sendPush, saveDeviceToken };
