import { mkdir, readFile, writeFile } from 'node:fs/promises';

const source = new URL('./fridge-3am.png', import.meta.url);
const outputPath = '/output/entry.png';
const maxBytes = 1_048_576;
const maxDimension = 1024;
const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

async function main(): Promise<void> {
  const image = await readFile(source);
  if (image.length > maxBytes) {
    throw new Error(`Image is ${image.length} bytes; maximum is ${maxBytes}.`);
  }
  if (image.length < 33 || !image.subarray(0, 8).equals(pngSignature)) {
    throw new Error('Source is not a PNG with a complete IHDR chunk.');
  }
  if (image.readUInt32BE(8) !== 13 || image.toString('ascii', 12, 16) !== 'IHDR') {
    throw new Error('PNG must begin with a 13-byte IHDR chunk.');
  }
  const width = image.readUInt32BE(16);
  const height = image.readUInt32BE(20);
  if (width === 0 || height === 0 || width > maxDimension || height > maxDimension) {
    throw new Error(`Invalid dimensions ${width}x${height}; each must be 1–${maxDimension}.`);
  }

  try {
    await mkdir('/output', { recursive: true });
  } catch (error) {
    throw new Error('Cannot create output directory /output.', { cause: error });
  }
  try {
    await writeFile(outputPath, image);
    const written = await readFile(outputPath);
    if (!written.equals(image)) {
      throw new Error('Written image does not match the source bytes.');
    }
  } catch (error) {
    throw new Error(`Cannot write and verify ${outputPath}.`, { cause: error });
  }
  console.log(`${outputPath} | ${image.length} bytes | ${width}x${height}`);
}

main().catch((error: unknown) => {
  const messages: string[] = [];
  let current: unknown = error;
  while (current instanceof Error) {
    messages.push(current.message);
    current = current.cause;
  }
  if (current !== undefined) messages.push(String(current));
  console.error(`Fridge entry failed: ${messages.join(' Caused by: ')}`);
  process.exitCode = 1;
});
