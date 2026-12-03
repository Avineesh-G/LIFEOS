import { Capacitor, registerPlugin } from '@capacitor/core';

interface NativeComputePluginInterface {
  compressImage(options: {
    dataUrl: string;
    maxDimension: number;
    quality: number;
  }): Promise<{ dataUrl: string }>;
  hashPin(options: {
    pin: string;
    saltBase64: string;
  }): Promise<{ hash: string }>;
}

const NativeCompute = registerPlugin<NativeComputePluginInterface>('NativeCompute');

function canUseNativeCompute(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      Capacitor.isNativePlatform() &&
      Capacitor.isPluginAvailable('NativeCompute')
    );
  } catch {
    return false;
  }
}

export async function compressImageNative(
  dataUrl: string,
  maxDimension: number,
  quality: number
): Promise<string | null> {
  if (!canUseNativeCompute()) return null;
  try {
    const result = await NativeCompute.compressImage({ dataUrl, maxDimension, quality });
    return typeof result?.dataUrl === 'string' && result.dataUrl.length > 0 ? result.dataUrl : null;
  } catch {
    return null;
  }
}

export async function hashPinNative(pin: string, saltBase64: string): Promise<string | null> {
  if (!canUseNativeCompute()) return null;
  try {
    const result = await NativeCompute.hashPin({ pin, saltBase64 });
    return typeof result?.hash === 'string' && result.hash.length > 0 ? result.hash : null;
  } catch {
    return null;
  }
}

