import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);

function bufferToPart(buffer, mimeType) {
  return { inlineData: { data: buffer.toString("base64"), mimeType } };
}

export async function processWithGemini(buffer, mimeType, mode) {
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  let prompt = "";
  if (mode === "math") prompt = "Solve this math problem. Give only final answer.";
  else if (mode === "translation") prompt = "Translate the text in this image to English.";
  else if (mode === "object-detection") prompt = "Identify all objects in this image.";

  const imgPart = bufferToPart(buffer, mimeType);
  const res = await model.generateContent([prompt, imgPart]);

  return res.response.text().trim();
}
