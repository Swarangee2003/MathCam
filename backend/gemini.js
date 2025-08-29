import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);

function bufferToPart(buffer, mimeType) {
  return { inlineData: { data: buffer.toString("base64"), mimeType } };
}

export async function processWithGemini(buffer, mimeType, mode) {
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  let prompt = "";
  if (mode === "math") prompt = "Solve this math problem. Give only final answer with very small explaination of calculation.";
  else if (mode === "translation") prompt = "Translate the text in this image to English.";
  else if (mode === "object-detection") prompt = "Identify all objects in this image.";
  else if(mode === "gesture-recognition") prompt="predict the gesture or mood of this person in the photo in one word"
  else if(mode === "sign-language") prompt="predict the word from sign language to english in one line according to ASL"
  else if(mode === "outfit-rating") prompt="give a rating and a small feedback based on the outfit wore by a person and add one line some suggestions "

  const imgPart = bufferToPart(buffer, mimeType);
  const res = await model.generateContent([prompt, imgPart]);

  return res.response.text().trim();
}
