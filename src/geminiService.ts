import { Exercise, PhoneticPair } from './types';

interface ApiErrorResponse {
  error?: string;
}

interface ApiResponse<T> {
  data?: T;
  error?: string;
}

async function callGemini<T>(action: string, payload: Record<string, unknown>): Promise<T> {
  const response = await fetch('/api/gemini', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...payload }),
  });

  const result = (await response.json()) as ApiResponse<T> & ApiErrorResponse;
  if (!response.ok) {
    throw new Error(result.error || 'Não foi possível falar com o serviço de IA.');
  }

  if (result.data === undefined) {
    throw new Error(result.error || 'A resposta do serviço de IA está vazia.');
  }

  return result.data;
}

function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i += 1) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel += 1) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i += 1) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768;
    }
  }

  return buffer;
}

export async function playAudio(text: string): Promise<void> {
  try {
    const base64Audio = await callGemini<string>('audio', { text });
    const audioContext = new AudioContext({ sampleRate: 24000 });
    const audioBuffer = await decodeAudioData(decode(base64Audio), audioContext, 24000, 1);
    const source = audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContext.destination);
    source.start();
  } catch (error) {
    console.error('Erro ao gerar áudio:', error);
  }
}

export function generateExercises(pair: PhoneticPair): Promise<Exercise[]> {
  return callGemini<Exercise[]>('exercises', { pair });
}

export function generateFunStory(pair: PhoneticPair): Promise<string> {
  return callGemini<string>('story', { pair });
}
