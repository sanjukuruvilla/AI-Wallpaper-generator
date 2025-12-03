import { GoogleGenAI, GenerateContentResponse, Part } from "@google/genai";

const IMAGE_MODEL_NAME = 'gemini-2.5-flash-image';
const VIDEO_MODEL_NAME = 'veo-3.1-fast-generate-preview';

/**
 * Generates or edits an image using Gemini 2.5 Flash Image.
 */
export const generateOrEditImage = async (
  prompt: string,
  negativePrompt?: string,
  inputImageBase64?: string,
  inputImageMimeType?: string,
  aspectRatio: string = "16:9"
): Promise<{ imageUrl: string | null; text: string | null }> => {
  
  // Create instance here to ensure fresh API key usage if it changes
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const parts: Part[] = [];

  // If we have an input image, add it first (Editing mode)
  if (inputImageBase64 && inputImageMimeType) {
    const cleanBase64 = inputImageBase64.replace(/^data:image\/\w+;base64,/, "");
    parts.push({
      inlineData: {
        data: cleanBase64,
        mimeType: inputImageMimeType,
      },
    });
  }

  let finalPrompt = prompt;
  if (negativePrompt && negativePrompt.trim()) {
    finalPrompt += `\n\nEnsure the image does NOT contain the following elements (Negative Prompt): ${negativePrompt}`;
  }

  parts.push({ text: finalPrompt });

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: IMAGE_MODEL_NAME,
      // Use the simpler object format for contents as per SDK examples for media models
      contents: { parts: parts },
      config: {
        imageConfig: {
          aspectRatio: aspectRatio,
        }
      }
    });

    let generatedImageUrl: string | null = null;
    let generatedText: string | null = null;

    if (response.candidates && response.candidates.length > 0) {
      const content = response.candidates[0].content;
      if (content && content.parts) {
        for (const part of content.parts) {
          if (part.inlineData) {
            const base64String = part.inlineData.data;
            generatedImageUrl = `data:image/png;base64,${base64String}`;
          } else if (part.text) {
             generatedText = part.text;
          }
        }
      }
    }

    return { imageUrl: generatedImageUrl, text: generatedText };
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw error;
  }
};

/**
 * Generates a video using Veo.
 */
export const generateVideo = async (
  prompt: string,
  negativePrompt?: string,
  aspectRatio: string = "16:9",
  inputImageBase64?: string,
  inputImageMimeType?: string
): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  // Veo config
  // Only 16:9 and 9:16 are supported for Veo fast preview
  const validAspectRatio = aspectRatio === "9:16" ? "9:16" : "16:9"; 
  
  let operation;

  try {
    const config = {
      numberOfVideos: 1,
      resolution: '1080p',
      aspectRatio: validAspectRatio
    };

    let finalPrompt = prompt;
    if (negativePrompt && negativePrompt.trim()) {
      finalPrompt += `\n\nNegative prompt (exclude): ${negativePrompt}`;
    }

    if (inputImageBase64 && inputImageMimeType) {
      const cleanBase64 = inputImageBase64.replace(/^data:image\/\w+;base64,/, "");
      operation = await ai.models.generateVideos({
        model: VIDEO_MODEL_NAME,
        prompt: finalPrompt, // Prompt is optional but recommended
        image: {
          imageBytes: cleanBase64,
          mimeType: inputImageMimeType,
        },
        config: config
      });
    } else {
      operation = await ai.models.generateVideos({
        model: VIDEO_MODEL_NAME,
        prompt: finalPrompt,
        config: config
      });
    }

    // Polling loop
    while (!operation.done) {
      await new Promise(resolve => setTimeout(resolve, 5000)); // Poll every 5s
      operation = await ai.operations.getVideosOperation({ operation: operation });
    }

    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    
    if (!downloadLink) {
      throw new Error("Video generation completed but no URI returned.");
    }

    // Append API key for download
    const videoUrl = `${downloadLink}&key=${process.env.API_KEY}`;
    return videoUrl;

  } catch (error) {
    console.error("Veo API Error:", error);
    throw error;
  }
};