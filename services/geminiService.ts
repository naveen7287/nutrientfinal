
import { GoogleGenAI, Type } from "@google/genai";
import { UserProfile, IngredientItem } from "../types";

export interface FoodRecognitionResult {
  foodName: string;
  confidence: number;
  ingredients: IngredientItem[];
  suggestedPortionSize: number;
  isHealthy: boolean;
  explanation: string;
  healthWarning?: {
    condition: string;
    risk: string;
    consequences: string;
  };
  benefitScore: number;
  likelySource: 'restaurant' | 'homemade';
}

export const analyzeFoodImage = async (
  base64Image: string, 
  userProfile?: UserProfile
): Promise<FoodRecognitionResult> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = "gemini-3-flash-preview";
  
  const healthContext = userProfile?.healthIssues.length 
    ? `The user has these health conditions/allergies: ${userProfile.healthIssues.join(', ')}. 
       Check if this food is dangerous for them. If yes, fill the 'healthWarning' object.`
    : '';

  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        parts: [
          { inlineData: { mimeType: 'image/jpeg', data: base64Image } },
          {
            text: `Analyze this food. ${healthContext} 
            Break it down into ingredients with estimated calories for a standard portion.
            Return valid JSON only.`,
          }
        ],
      }
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          foodName: { type: Type.STRING },
          confidence: { type: Type.NUMBER },
          ingredients: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                calories: { type: Type.NUMBER }
              },
              required: ['name', 'calories']
            }
          },
          suggestedPortionSize: { type: Type.NUMBER },
          isHealthy: { type: Type.BOOLEAN },
          explanation: { type: Type.STRING },
          healthWarning: {
            type: Type.OBJECT,
            properties: {
              condition: { type: Type.STRING },
              risk: { type: Type.STRING },
              consequences: { type: Type.STRING }
            }
          },
          benefitScore: { type: Type.NUMBER },
          likelySource: { type: Type.STRING, enum: ['restaurant', 'homemade'] }
        },
        required: ['foodName', 'confidence', 'ingredients', 'suggestedPortionSize', 'isHealthy', 'explanation', 'benefitScore', 'likelySource']
      }
    }
  });

  return JSON.parse(response.text || '{}');
};

export const getFoodSuggestions = async (userProfile: UserProfile): Promise<string[]> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const prompt = `Based on a user with health issues: ${userProfile.healthIssues.join(', ') || 'None'} and goal ${userProfile.goal}, suggest 4 healthy meals they should eat today. Return as JSON array of strings.`;
  
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: { responseMimeType: "application/json" }
  });

  try {
    return JSON.parse(response.text || '[]');
  } catch {
    return ["Avocado Toast", "Lentil Soup", "Steamed Fish", "Berry Smoothie"];
  }
};

export const getSmartAdvice = async (diary: any, user: any): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const prompt = `Give a short motivational health tip for a user with conditions: ${user.healthIssues.join(', ')}. Under 100 chars.`;
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt
  });
  return response.text || "Fuel your body with nutrients, not just calories!";
};
