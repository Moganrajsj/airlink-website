import { randomBytes } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, rename, stat } from "node:fs/promises";
import path from "node:path";

const TARGET_DIR = path.join(process.cwd(), "public", "speedtest");
const TARGET_FILE = path.join(TARGET_DIR, "blob-25mb.bin");
const TARGET_BYTES = 25 * 1024 * 1024; // 25 MiB of incompressible random bytes
const CHUNK_BYTES = 1024 * 1024; // Write 1 MiB at a time

async function existsWithExpectedSize(filePath, expectedBytes) {
    try {
        const info = await stat(filePath);
        return info.isFile() && info.size === expectedBytes;
    } catch {
        return false;
    }
}

async function generate() {
    if (await existsWithExpectedSize(TARGET_FILE, TARGET_BYTES)) {
        console.log(`[speedtest] ${path.relative(process.cwd(), TARGET_FILE)} already exists (${TARGET_BYTES} bytes) — skipping.`);
        return;
    }

    await mkdir(TARGET_DIR, { recursive: true });
    const tempFile = `${TARGET_FILE}.tmp-${process.pid}`;

    await new Promise((resolve, reject) => {
        const stream = createWriteStream(tempFile);
        stream.on("error", reject);
        stream.on("finish", resolve);

        let remaining = TARGET_BYTES;
        const writeNext = () => {
            while (remaining > 0) {
                const size = Math.min(CHUNK_BYTES, remaining);
                remaining -= size;
                const ok = stream.write(randomBytes(size));
                if (!ok) {
                    stream.once("drain", writeNext);
                    return;
                }
            }
            stream.end();
        };

        writeNext();
    });

    await rename(tempFile, TARGET_FILE);
    console.log(`[speedtest] Generated ${path.relative(process.cwd(), TARGET_FILE)} (${TARGET_BYTES} bytes).`);
}

generate().catch((err) => {
    console.error("[speedtest] Failed to generate speed test payload:", err);
    process.exit(1);
});
