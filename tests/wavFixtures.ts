// Test .wav files, made in memory.

/** A PCM .wav with the given samples (-32768 to 32767), with an extra chunk before the data. */
export function makeWav(samples: number[], bitsPerSample: 8 | 16 = 16, channels = 1, sampleRate = 22050): Buffer {
	const bytesPerSample = bitsPerSample / 8;
	const data = Buffer.alloc(samples.length * bytesPerSample);
	samples.forEach((sample, index) => {
		if (bitsPerSample === 8) data.writeUInt8(Math.max(0, Math.min(255, Math.round(sample / 256) + 128)), index);
		else data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(sample))), index * 2);
	});
	const fmt = Buffer.alloc(24);
	fmt.write("fmt ", 0, "ascii");
	fmt.writeUInt32LE(16, 4);
	fmt.writeUInt16LE(1, 8);
	fmt.writeUInt16LE(channels, 10);
	fmt.writeUInt32LE(sampleRate, 12);
	fmt.writeUInt32LE(sampleRate * channels * bytesPerSample, 16);
	fmt.writeUInt16LE(channels * bytesPerSample, 20);
	fmt.writeUInt16LE(bitsPerSample, 22);
	const list = Buffer.from("LIST\x03\x00\x00\x00abc\x00", "binary");
	const dataHeader = Buffer.alloc(8);
	dataHeader.write("data", 0, "ascii");
	dataHeader.writeUInt32LE(data.length, 4);
	const body = Buffer.concat([Buffer.from("WAVE", "ascii"), fmt, list, dataHeader, data]);
	const riff = Buffer.alloc(8);
	riff.write("RIFF", 0, "ascii");
	riff.writeUInt32LE(body.length, 4);
	return Buffer.concat([riff, body]);
}
