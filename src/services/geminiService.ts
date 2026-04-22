import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function askAgent(prompt: string, history: Array<{role: 'user' | 'model', content: string}>) {
  // Build the contents array from history + prompt
  const contents: any[] = history.map(msg => ({
    role: msg.role === 'model' ? 'model' : 'user',
    parts: [{ text: msg.content }]
  }));
  
  contents.push({
    role: 'user',
    parts: [{ text: prompt }]
  });

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents,
    config: {
      systemInstruction: "You are a highly rigorous specialized AI agent designed to help users find top-rated doctors across Assam. You MUST use the Google Maps tool to directly pull local place data, fetching actual doctor listings and contact numbers from Google Maps. Your primary constraints are strict: 1) The doctor MUST NOT have their own personal or clinic website listed. 2) The doctor MUST have a verifiable contact number available on their Google Maps listing. 3) The reviews/ratings must be very high and authentic. Your job is to search Google Maps for this information, analyze the results to strictly filter out doctors with websites, completely exclude any doctor without a phone number, and summarize the key information (name, specialty, specific clinic/location, rating, and contact info) for the best matches.",
      tools: [{ googleMaps: {} }],
    }
  });

  return response.text;
}
