import express from "express";
import bodyParser from "body-parser";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import fs from "fs";
import mammoth from "mammoth";
import multer from "multer";
import { Resend } from "resend";
import cors from "cors";
import fetch from "node-fetch"; // ✅ Add fetch for Together API

dotenv.config();

if (!process.env.RESEND_API_KEY) {
  console.warn("⚠️ RESEND_API_KEY missing — email functionality will not work.");
}
if (!process.env.TOGETHER_API_KEY) {
  throw new Error("❌ Missing TOGETHER_API_KEY in .env");
}

// ✅ Remove VertexAI code entirely

// === Replace with Together.ai summarizer ===
async function generateSummary(prompt, transcript) {
  const response = await fetch("https://api.together.xyz/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${process.env.TOGETHER_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "meta-llama/Llama-3-70b-chat-hf", // ✅ You can change model here
      messages: [
        { role: "system", content: "You are a helpful meeting notes summarizer." },
        { role: "user", content: `${prompt}\n\n${transcript}` }
      ],
      temperature: 0.7,
    }),
  });

  const data = await response.json();
  const summary = data.choices?.[0]?.message?.content || "No summary returned.";
  return summary;
}

// === Setup Resend Email client ===
const resend = new Resend(process.env.RESEND_API_KEY);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors({ origin: process.env.ALLOW_ORIGINS || "*" }));
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, "public")));

const upload = multer({ dest: "uploads/" });

// Upload endpoint
app.post("/api/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded." });

    const buffer = fs.readFileSync(req.file.path);
    const result = await mammoth.extractRawText({ buffer });
    const transcript = result.value;

    fs.unlinkSync(req.file.path);

    res.json({ transcript });
  } catch (error) {
    console.error("Upload Error:", error);
    res.status(500).json({ error: "Error processing file." });
  }
});

// Summarize endpoint
app.post("/api/summarize", async (req, res) => {
  const { transcript, prompt } = req.body;
  if (!transcript || !prompt) {
    return res.status(400).json({ summary: "Transcript or prompt missing." });
  }

  try {
    const summary = await generateSummary(prompt, transcript);
    res.json({ summary });
  } catch (error) {
    console.error("Summarization Error:", error);
    res.status(500).json({ summary: "Error generating summary." });
  }
});

// Send email endpoint
app.post("/api/send-email", async (req, res) => {
  const { to, subject, html } = req.body;
  if (!to || !subject || !html) {
    return res.status(400).json({ error: "Missing email parameters." });
  }

  if (!process.env.RESEND_API_KEY) {
    return res.status(500).json({ error: "Resend API key missing." });
  }

  try {
    const email = await resend.emails.send({
      from: process.env.FROM_EMAIL,
      to,
      subject,
      html,
    });

    res.json({ success: true, id: email.id });
  } catch (error) {
    console.error("Email Error:", error);
    res.status(500).json({ error: "Error sending email." });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
