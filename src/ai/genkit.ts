import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/google-genai';
import {GoogleGenAI} from '@google/genai';

const getApiKey = () => {
  const apiKey = process.env.GEMINI_API_KEY?.trim().replace(/^["']|["']$/g, '');
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not defined in the environment variables.');
  }
  return apiKey;
};

export const getGenAI = () => {
  return new GoogleGenAI({ apiKey: getApiKey() });
};

export const ai = genkit({
  plugins: [
    googleAI({
      apiKey: process.env.GEMINI_API_KEY?.trim().replace(/^["']|["']$/g, ''),
    }),
  ],
  model: 'googleai/gemini-3-flash-preview', // Using gemini-3-flash-preview as recommended.
  telemetry: {
    ignoreFailedSpan: true,
  },
});
