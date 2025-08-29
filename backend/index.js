import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import { processWithGemini } from "./gemini.js";

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({ storage: multer.memoryStorage() });

app.post("/api/analyze", upload.single("image"), async (req, res) => {
  try {
    const { mode } = req.body;
    if (!req.file) return res.status(400).json({ error: "No image uploaded" });

    const result = await processWithGemini(req.file.buffer, req.file.mimetype, mode);
    res.json({ result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
