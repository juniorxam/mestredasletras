import { GoogleGenAI, Modality, Type } from '@google/genai';
import type { VercelRequest, VercelResponse } from '@vercel/node';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

type Action = 'audio' | 'exercises' | 'story';

function getPair(value: unknown): string {
  if (typeof value !== 'string' || !/^[A-Z]+(?:-[A-Z]+)+$/.test(value)) {
    throw new Error('Par de letras inválido.');
  }
  return value;
}

async function generateImage(word: string): Promise<string> {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [{ text: `Uma ilustração infantil colorida, fofa e didática de: ${word}. Fundo branco, estilo desenho animado alegre, sem textos.` }],
      },
    });

    const parts = response.candidates?.[0]?.content?.parts ?? [];
    const image = parts.find((part) => part.inlineData?.data)?.inlineData?.data;
    if (image) return `data:image/png;base64,${image}`;
  } catch (error) {
    console.error('Erro na imagem:', error);
  }

  return `https://picsum.photos/seed/${encodeURIComponent(word)}/400/300`;
}

async function handleAction(action: Action, body: Record<string, unknown>): Promise<unknown> {
  if (action === 'audio') {
    const text = typeof body.text === 'string' ? body.text.slice(0, 500) : '';
    if (!text) throw new Error('Texto para áudio não informado.');

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-preview-tts',
      contents: [{ parts: [{ text: `Leia de forma clara e carinhosa para uma criança: ${text}` }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
      },
    });

    const audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!audio) throw new Error('O serviço não retornou áudio.');
    return audio;
  }

  const pair = getPair(body.pair);
  if (action === 'story') {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Escreva uma história curtíssima (máximo 4 frases) em PORTUGUÊS DO BRASIL para crianças. Use muitas palavras com ${pair.split('-').join(' e ')}.`,
    });
    return response.text || 'Vamos brincar com as letras!';
  }

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Gere 8 exercícios de completar palavras em PORTUGUÊS DO BRASIL para crianças de 7 a 8 anos, focando na distinção entre as letras ${pair.split('-').join(' e ')}. IMPORTANTE: Todas as palavras devem ser substantivos concretos fáceis de desenhar (animais, objetos). Retorne um array JSON com word (ex: JA_ELA), options (ex: ['N', 'M']), correctOption e fullWord.`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            word: { type: Type.STRING },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            correctOption: { type: Type.STRING },
            fullWord: { type: Type.STRING },
          },
          required: ['word', 'options', 'correctOption', 'fullWord'],
        },
      },
    },
  });

  const exercises = JSON.parse(response.text || '[]') as Array<Record<string, unknown>>;
  return Promise.all(exercises.map(async (exercise, index) => ({
    ...exercise,
    id: `ex-${pair}-${index}`,
    imageData: await generateImage(String(exercise.fullWord)),
  })));
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({ error: 'GEMINI_API_KEY não configurada na Vercel.' });
  }

  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const action = body.action;
    if (action !== 'audio' && action !== 'exercises' && action !== 'story') {
      return res.status(400).json({ error: 'Ação inválida.' });
    }

    const data = await handleAction(action, body);
    return res.status(200).json({ data });
  } catch (error) {
    console.error('Erro na API Gemini:', error);
    const message = error instanceof Error ? error.message : 'Erro inesperado no servidor.';
    return res.status(500).json({ error: message });
  }
}
