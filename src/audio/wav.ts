// Reading and writing the embedded sounds at runtime: base64, done here because the plugin API does not
// promise atob() and btoa(), and the samples of an uncompressed PCM .wav (8 or 16 bit, as the build checks).

const base64Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const base64Values: number[] = [];
for (let index = 0; index < base64Alphabet.length; index++) {
	base64Values[base64Alphabet.charCodeAt(index)] = index;
}

export function base64ToBytes(base64: string): Uint8Array {
	let length = base64.length;
	while (length > 0 && base64.charAt(length - 1) === "=") length--;
	const bytes = new Uint8Array(Math.floor(length * 3 / 4));
	let byteIndex = 0;
	for (let index = 0; index < length; index += 4) {
		const a = base64Values[base64.charCodeAt(index)] ?? 0;
		const b = base64Values[base64.charCodeAt(index + 1)] ?? 0;
		const c = index + 2 < length ? base64Values[base64.charCodeAt(index + 2)] ?? 0 : 0;
		const d = index + 3 < length ? base64Values[base64.charCodeAt(index + 3)] ?? 0 : 0;
		const triple = (a << 18) | (b << 12) | (c << 6) | d;
		if (byteIndex < bytes.length) bytes[byteIndex++] = (triple >> 16) & 0xFF;
		if (byteIndex < bytes.length) bytes[byteIndex++] = (triple >> 8) & 0xFF;
		if (byteIndex < bytes.length) bytes[byteIndex++] = triple & 0xFF;
	}
	return bytes;
}

export function bytesToBase64(bytes: Uint8Array): string {
	// Joined from pieces rather than grown one character at a time, which keeps long sounds quick to encode.
	const pieces: string[] = [];
	let piece = "";
	for (let index = 0; index < bytes.length; index += 3) {
		const a = bytes[index];
		const b = index + 1 < bytes.length ? bytes[index + 1] : 0;
		const c = index + 2 < bytes.length ? bytes[index + 2] : 0;
		const triple = (a << 16) | (b << 8) | c;
		piece += base64Alphabet.charAt((triple >> 18) & 63) + base64Alphabet.charAt((triple >> 12) & 63)
			+ (index + 1 < bytes.length ? base64Alphabet.charAt((triple >> 6) & 63) : "=")
			+ (index + 2 < bytes.length ? base64Alphabet.charAt(triple & 63) : "=");
		if (piece.length >= 4096) {
			pieces.push(piece);
			piece = "";
		}
	}
	pieces.push(piece);
	return pieces.join("");
}

/** Where the samples of a PCM .wav are, and how they are laid out. */
export interface WavLayout {
	channels: number;
	sampleRate: number;
	bitsPerSample: 8 | 16;
	/** Byte offset and length of the sample data. */
	dataOffset: number;
	dataLength: number;
}

function readUint16(bytes: Uint8Array, offset: number): number {
	return bytes[offset] | (bytes[offset + 1] << 8);
}

function readUint32(bytes: Uint8Array, offset: number): number {
	return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16)) + bytes[offset + 3] * 0x1000000;
}

function readTag(bytes: Uint8Array, offset: number): string {
	return String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
}

/** The layout of an uncompressed 8 or 16 bit PCM .wav, or undefined for anything else. */
export function readWavLayout(bytes: Uint8Array): WavLayout | undefined {
	if (bytes.length < 12 || readTag(bytes, 0) !== "RIFF" || readTag(bytes, 8) !== "WAVE") return undefined;
	let format: { channels: number; sampleRate: number; bitsPerSample: number } | undefined;
	// Chunks are padded to an even size.
	for (let offset = 12; offset + 8 <= bytes.length; ) {
		const tag = readTag(bytes, offset);
		const size = readUint32(bytes, offset + 4);
		const body = offset + 8;
		if (tag === "fmt " && size >= 16 && body + 16 <= bytes.length) {
			let audioFormat = readUint16(bytes, body);
			// WAVE_FORMAT_EXTENSIBLE: the real format is the first two bytes of the sub-format GUID.
			if (audioFormat === 0xFFFE && size >= 40) audioFormat = readUint16(bytes, body + 24);
			if (audioFormat !== 1) return undefined;
			format = { channels: readUint16(bytes, body + 2), sampleRate: readUint32(bytes, body + 4), bitsPerSample: readUint16(bytes, body + 14) };
		}
		else if (tag === "data" && format) {
			if (format.channels < 1 || (format.bitsPerSample !== 8 && format.bitsPerSample !== 16)) return undefined;
			return {
				channels: format.channels,
				sampleRate: format.sampleRate,
				bitsPerSample: format.bitsPerSample,
				dataOffset: body,
				dataLength: Math.min(size, bytes.length - body)
			};
		}
		offset = body + size + (size % 2);
	}
	return undefined;
}

/** The samples as numbers from -32768 to 32767, channels interleaved; 8 bit samples are scaled up to that range. */
export function readSamples(bytes: Uint8Array, layout: WavLayout): Float32Array {
	if (layout.bitsPerSample === 8) {
		const samples = new Float32Array(layout.dataLength);
		for (let index = 0; index < samples.length; index++) {
			samples[index] = (bytes[layout.dataOffset + index] - 128) * 256;
		}
		return samples;
	}
	const samples = new Float32Array(Math.floor(layout.dataLength / 2));
	for (let index = 0; index < samples.length; index++) {
		const value = readUint16(bytes, layout.dataOffset + index * 2);
		samples[index] = value >= 0x8000 ? value - 0x10000 : value;
	}
	return samples;
}

/** A copy of the .wav with its samples replaced; every other chunk is kept as it was. */
export function withSamples(bytes: Uint8Array, layout: WavLayout, samples: Float32Array): Uint8Array {
	const result = new Uint8Array(bytes.length);
	result.set(bytes);
	for (let index = 0; index < samples.length; index++) {
		if (layout.bitsPerSample === 8) {
			const value = Math.round(samples[index] / 256) + 128;
			result[layout.dataOffset + index] = value < 0 ? 0 : value > 255 ? 255 : value;
		}
		else {
			let value = Math.round(samples[index]);
			value = value < -32768 ? -32768 : value > 32767 ? 32767 : value;
			if (value < 0) value += 0x10000;
			result[layout.dataOffset + index * 2] = value & 0xFF;
			result[layout.dataOffset + index * 2 + 1] = (value >> 8) & 0xFF;
		}
	}
	return result;
}
