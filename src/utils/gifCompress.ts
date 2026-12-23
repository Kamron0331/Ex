/**
 * Lazy-loaded pure-JS animated GIF compressor for files over 8 MB.
 * Uses browser-native ImageDecoder (Chromium / Edge / WebView2) + dynamic import('gifenc')
 * so users who never upload oversized GIFs pay zero extra bundle weight.
 */

export const MAX_GIF_BYTES = 8 * 1024 * 1024;

interface CompressionTier {
  maxDim: number;
  maxColors: number;
  maxFrames: number;
  minFrameMs: number;
  label: string;
}

const COMPRESSION_TIERS: CompressionTier[] = [
  {maxDim: 640, maxColors: 128, maxFrames: 72, minFrameMs: 45, label: '640px · 128 colors'},
  {maxDim: 480, maxColors: 64, maxFrames: 54, minFrameMs: 75, label: '480px · 64 colors'},
  {maxDim: 360, maxColors: 48, maxFrames: 38, minFrameMs: 110, label: '360px · 48 colors'},
  {maxDim: 280, maxColors: 32, maxFrames: 28, minFrameMs: 140, label: '280px · 32 colors'},
];

interface ImageDecoderLike {
  tracks: {
    ready: Promise<void>;
    selectedTrack: {frameCount: number} | null;
  };
  decode: (opts: {frameIndex: number}) => Promise<{
    image: VideoFrame;
    complete: boolean;
  }>;
  close: () => void;
}

type ImageDecoderCtor = new (init: {data: ArrayBuffer; type: string}) => ImageDecoderLike;

async function encodeWithTier(
  data: ArrayBuffer,
  mime: string,
  tier: CompressionTier,
  gifencMod: typeof import('gifenc'),
  ImageDecoderClass: ImageDecoderCtor
): Promise<Blob> {
  const decoder = new ImageDecoderClass({data: data.slice(0), type: mime || 'image/gif'});
  try {
    await decoder.tracks.ready;
    const totalFrames = Math.max(1, decoder.tracks.selectedTrack?.frameCount || 1);
    const frameStep = Math.max(1, Math.ceil(totalFrames / tier.maxFrames));

    const first = await decoder.decode({frameIndex: 0});
    const srcW = first.image.displayWidth || 1;
    const srcH = first.image.displayHeight || 1;
    const scale = Math.min(1, tier.maxDim / Math.max(srcW, srcH));
    const targetW = Math.max(16, Math.round(srcW * scale));
    const targetH = Math.max(16, Math.round(srcH * scale));
    first.image.close();

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d', {willReadFrequently: true});
    if (!ctx) throw new Error('Canvas unavailable for GIF compression.');

    const {GIFEncoder, quantize, applyPalette} = gifencMod;
    const gif = GIFEncoder();

    let accumulatedDelayMs = 0;
    for (let i = 0; i < totalFrames; i += frameStep) {
      const result = await decoder.decode({frameIndex: i});
      const frame = result.image;
      const rawDelayMs = Math.max(20, Math.round((frame.duration || 100000) / 1000)) * frameStep;
      accumulatedDelayMs += rawDelayMs;

      if (i > 0 && accumulatedDelayMs < tier.minFrameMs && i + frameStep < totalFrames) {
        frame.close();
        continue;
      }

      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(frame, 0, 0, targetW, targetH);
      frame.close();

      const imgData = ctx.getImageData(0, 0, targetW, targetH).data;
      const palette = quantize(imgData, tier.maxColors);
      const index = applyPalette(imgData, palette);

      gif.writeFrame(index, targetW, targetH, {
        palette,
        delay: Math.max(20, accumulatedDelayMs),
        repeat: 0,
      });
      accumulatedDelayMs = 0;
    }

    gif.finish();
    const outBytes = gif.bytes();
    const buffer = outBytes.buffer.slice(outBytes.byteOffset, outBytes.byteOffset + outBytes.byteLength);
    return new Blob([buffer as ArrayBuffer], {type: 'image/gif'});
  } finally {
    try {
      decoder.close();
    } catch {
      // Ignore close errors
    }
  }
}

export async function compressGifToFit(
  file: File,
  onProgress?: (msg: string) => void
): Promise<{blob: Blob; compressed: boolean; originalSize: number; finalSize: number}> {
  if (file.size <= MAX_GIF_BYTES) {
    return {blob: file, compressed: false, originalSize: file.size, finalSize: file.size};
  }

  const ImageDecoderClass = (globalThis as unknown as {ImageDecoder?: ImageDecoderCtor}).ImageDecoder;
  if (!ImageDecoderClass) {
    throw new Error(
      'This GIF is over 8 MB and your browser does not support built-in GIF compression. Use a smaller GIF or direct URL.'
    );
  }

  onProgress?.(`Compressing ${(file.size / (1024 * 1024)).toFixed(1)} MB GIF to fit under 8 MB...`);
  const [data, gifencMod] = await Promise.all([file.arrayBuffer(), import('gifenc')]);

  let smallest: Blob | null = null;
  for (const tier of COMPRESSION_TIERS) {
    onProgress?.(`Compressing GIF (${tier.label})...`);
    const candidate = await encodeWithTier(data, file.type || 'image/gif', tier, gifencMod, ImageDecoderClass);
    if (!smallest || candidate.size < smallest.size) smallest = candidate;
    if (candidate.size <= MAX_GIF_BYTES) {
      return {
        blob: candidate,
        compressed: true,
        originalSize: file.size,
        finalSize: candidate.size,
      };
    }
  }

  if (smallest && smallest.size <= MAX_GIF_BYTES) {
    return {blob: smallest, compressed: true, originalSize: file.size, finalSize: smallest.size};
  }

  throw new Error(
    `Could not compress GIF under 8 MB (smallest pass was ${smallest ? (smallest.size / (1024 * 1024)).toFixed(1) : '?'} MB). Try trimming its length.`
  );
}
