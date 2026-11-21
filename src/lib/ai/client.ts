import OpenAI from "openai";

// Log warning if API key is not present during production runtime
if (!process.env.OPENAI_API_KEY) {
  console.warn("[OpenAI] Warning: OPENAI_API_KEY environment variable is not set.");
}

export const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || "dummy-key-for-build",
});
