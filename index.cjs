const express = require("express");
const bodyParser = require("body-parser");
const sqlite3 = require("sqlite3").verbose();
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const cors = require("cors");
const fetch = require("node-fetch");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "devsecret";

app.use(cors());
app.use(bodyParser.json());
app.use(express.static("public"));

// 🧠 Detect AI provider automatically
const AI_PROVIDER = process.env.OPENROUTER_API_KEY
  ? "openrouter"
  : process.env.OPENAI_API_KEY
  ? "openai"
  : null;

if (!AI_PROVIDER) {
  console.error("❌ No API key found! Add OPENAI_API_KEY or OPENROUTER_API_KEY to your .env file.");
  process.exit(1);
}

const AI_ENDPOINT =
  AI_PROVIDER === "openrouter"
    ? "https://openrouter.ai/api/v1/chat/completions"
    : "https://api.openai.com/v1/chat/completions";

const AI_KEY =
  AI_PROVIDER === "openrouter"
    ? process.env.OPENROUTER_API_KEY
    : process.env.OPENAI_API_KEY;

// 🗄️ SQLite database setup
const db = new sqlite3.Database("database.sqlite");

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      sender TEXT,
      content TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (session_id) REFERENCES sessions(id)
    )
  `);
});

// 🔐 Authentication middleware
function auth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: "No token" });
  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
}

// 👤 Register user
app.post("/register", (req, res) => {
  const { email, password } = req.body;
  const hashed = bcrypt.hashSync(password, 10);

  db.run(
    "INSERT INTO users (email, password) VALUES (?, ?)",
    [email, hashed],
    function (err) {
      if (err) {
        console.error("Register error:", err.message);
        return res.status(400).json({ error: "Registration failed" });
      }
      const token = jwt.sign({ id: this.lastID, email }, JWT_SECRET);
      res.json({ token });
    }
  );
});

// 🔑 Login user
app.post("/login", (req, res) => {
  const { email, password } = req.body;
  db.get("SELECT * FROM users WHERE email = ?", [email], (err, user) => {
    if (err || !user) return res.status(401).json({ error: "Invalid credentials" });

    const match = bcrypt.compareSync(password, user.password);
    if (!match) return res.status(401).json({ error: "Invalid credentials" });

    const token = jwt.sign({ id: user.id, email }, JWT_SECRET);
    res.json({ token });
  });
});

// 💬 Get sessions
app.get("/sessions", auth, (req, res) => {
  db.all("SELECT * FROM sessions WHERE user_id = ?", [req.user.id], (err, rows) => {
    if (err) return res.status(500).json({ error: "DB error" });
    res.json(rows);
  });
});

// ➕ Create new chat session
app.post("/sessions", auth, (req, res) => {
  const { title } = req.body;
  db.run(
    "INSERT INTO sessions (user_id, title) VALUES (?, ?)",
    [req.user.id, title || "New Chat"],
    function (err) {
      if (err) return res.status(500).json({ error: "DB error" });
      res.json({ id: this.lastID, title: title || "New Chat" });
    }
  );
});

// 📜 Get messages for a session
app.get("/sessions/:id/messages", auth, (req, res) => {
  db.all(
    "SELECT * FROM messages WHERE session_id = ? ORDER BY timestamp ASC",
    [req.params.id],
    (err, rows) => {
      if (err) return res.status(500).json({ error: "DB error" });
      res.json({ messages: rows });
    }
  );
});

// 🌍 Language detection via LibreTranslate
async function detectLanguage(text) {
  try {
    const res = await fetch("https://libretranslate.de/detect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ q: text }),
    });
    const data = await res.json();
    return data[0]?.language || "en";
  } catch {
    return "en";
  }
}

// 🌍 Translation helper
async function translateText(text, source, target) {
  if (!text || target === source) return text;
  try {
    const response = await fetch("https://libretranslate.de/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ q: text, source, target, format: "text" }),
    });
    const data = await response.json();
    return data.translatedText || text;
  } catch (err) {
    console.error("Translation error:", err.message);
    return text;
  }
}

// 🤖 Chat endpoint (AI + date/time context)
app.post("/chat", auth, async (req, res) => {
  const { sessionId, message, lang } = req.body;

  db.run(
    "INSERT INTO messages (session_id, sender, content) VALUES (?, ?, ?)",
    [sessionId, "user", message]
  );

  // Detect language
  const detectedLang = await detectLanguage(message);
  const replyLang = lang || detectedLang || "en";

  // 🕒 Dynamic date/time
  const now = new Date();
  const currentDate = now.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const currentTime = now.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });

  let aiText = "";
  try {
    const response = await fetch(AI_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${AI_KEY}`,
        ...(AI_PROVIDER === "openrouter"
          ? {
              "HTTP-Referer": "http://localhost:3000",
              "X-Title": "Local AI Chat",
            }
          : {}),
      },
      body: JSON.stringify({
        model: "gpt-4o-mini", // or gpt-4o, gpt-3.5-turbo, etc.
        messages: [
          {
            role: "system",
            content: `You are a helpful AI assistant. The current date is ${currentDate}, and the current time is ${currentTime}. Always use this when asked about the date or time.`,
          },
          { role: "user", content: message },
        ],
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("❌ AI API Error:", data);
      aiText = `⚠️ API Error: ${data.error?.message || "Unknown error"}`;
    } else {
      aiText = data.choices?.[0]?.message?.content?.trim() || "⚠️ No AI response received.";
    }
  } catch (err) {
    console.error("AI Request Error:", err.message);
    aiText = "⚠️ Failed to reach AI server.";
  }

  // Translate AI response if needed
  const finalReply =
    replyLang === "en" ? aiText : await translateText(aiText, "en", replyLang);

  // Save AI reply
  db.run(
    "INSERT INTO messages (session_id, sender, content) VALUES (?, ?, ?)",
    [sessionId, "ai", finalReply]
  );

  res.json({ reply: finalReply, lang: replyLang });
});

// 🚀 Start server
app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
  console.log(`🤖 Using ${AI_PROVIDER.toUpperCase()} as AI provider`);
});
