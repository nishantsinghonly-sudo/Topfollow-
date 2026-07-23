const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const { TelegramClient } = require('telegram');
const { StringSession } = require('telegram/sessions');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// --- YOUR TELEGRAM CREDENTIALS ---
const apiId = 37407204;
const apiHash = '84e587803dd099d16ee819b02c57b077';

// Store client sessions temporarily (use a database like Redis for production!)
const sessionStore = new Map();

// 1. Send OTP to user's Telegram
app.post('/api/send-otp', async (req, res) => {
  const { phoneNumber } = req.body;
  if (!phoneNumber) return res.status(400).json({ error: 'Phone required' });

  try {
    const client = new TelegramClient(new StringSession(''), apiId, apiHash, {
      connectionRetries: 5,
    });
    await client.connect();
    await client.sendCode({ phoneNumber });
    
    // Store the client instance so we can use it to sign in later
    sessionStore.set(phoneNumber, client);
    
    res.json({ success: true, message: 'OTP sent' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to send OTP: ' + err.message });
  }
});

// 2. Verify OTP and return the Telethon Session String
app.post('/api/verify-otp', async (req, res) => {
  const { phoneNumber, code } = req.body;
  
  const client = sessionStore.get(phoneNumber);
  if (!client) {
    return res.status(400).json({ error: 'Session expired or OTP not requested. Please go back.' });
  }

  try {
    // Sign in with the OTP
    await client.signIn({ phoneNumber, phoneCode: code });
    
    // THIS IS YOUR TELEGRAPH SESSION STRING (The "Telethon session")
    const sessionString = client.session.save(); 
    
    // Optional: store this sessionString in your production database permanently here
    // await db.saveUserSession(phoneNumber, sessionString);

    // Clean up temporary map
    sessionStore.delete(phoneNumber);
    
    // Return the session string to the frontend
    res.json({ 
      success: true, 
      session: sessionString, // ← This is what you need!
      message: 'Login successful'
    });
    
  } catch (err) {
    console.error(err);
    // If user has 2FA password enabled, we would handle it here
    if (err.message.includes('password')) {
      return res.status(400).json({ error: '2FA password required' });
    }
    res.status(500).json({ error: 'Invalid code or expired: ' + err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));
