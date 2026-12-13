import {genkit} from 'genkit';
import {googleAI} from '@genkit-ai/google-genai';

export const ai = genkit({
  plugins: [googleAI()],
  model: `googleai/${process.env.GEMINI_MODEL || 'gemini-3.6-flash'}`,
});
