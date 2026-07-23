const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { TelegramClient } = require('telegram');
const { StringSession } = require('telegram/sessions');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// 🔑 REPLACE THESE TWO LINES WITH YOUR REAL DATA
const apiId = 37407204;
const apiHash = '84e587803dd099d16ee819b02c57b077';

const sessionStore = new Map();

app.post('/api/send-otp', async (req, res) => {
  const { phoneNumber } = req.body;
  if (!phoneNumber) return res.status(400).json({ error: 'Phone required' });

  try {
    const client = new TelegramClient(new StringSession(''), apiId, apiHash, {
      connectionRetries: 5,
    });
    await client.connect();
    await client.sendCode({ phoneNumber });
    sessionStore.set(phoneNumber, client);
    res.json({ success: true, message: 'OTP sent to your Telegram' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to send OTP' });
  }
});

app.post('/api/verify-otp', async (req, res) => {
  const { phoneNumber, code } = req.body;
  const client = sessionStore.get(phoneNumber);
  if (!client) return res.status(400).json({ error: 'Request OTP first' });

  try {
    await client.signIn({ phoneNumber, phoneCode: code });
    const sessionString = client.session.save();
    sessionStore.delete(phoneNumber);
    res.json({ success: true, session: sessionString });
  } catch (err) {
    res.status(500).json({ error: 'Invalid code or expired' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));
