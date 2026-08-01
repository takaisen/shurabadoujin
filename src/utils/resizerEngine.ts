import pica from 'pica';
import { readPsd } from 'ag-psd';
import UTIF from 'utif';

const picaInstance = pica();

export type ResizerOptions = {
    mode: 'height' | 'width' | 'longest' | 'scale' | 'none';
    targetValue: number; // px or %
    outputFormat: 'jpg' | 'png' | 'webp';
    jpegQuality: number;  // 0.1 to 1.0
};

export type ResizedFileResult = {
    originalFilename: string;
    outputFilename: string;
    blob: Blob;
    presetInfo: string;
    outputSize: [number, number];
    wasCmyk?: boolean;
};

function parsePsdHeaderDirectly(buffer: ArrayBuffer): { width: number; height: number; colorMode: number } | null {
    try {
        const view = new DataView(buffer);
        if (view.byteLength < 26) return null;
        if (view.getUint32(0) !== 0x38425053) return null; // '8BPS'
        const height = view.getUint32(14);
        const width = view.getUint32(18);
        const colorMode = view.getUint16(24);
        return { width, height, colorMode };
    } catch {
        return null;
    }
}

const GAMMA_LUT = (() => {
    const lut = new Uint8Array(256);
    for (let i = 0; i <= 255; i++) {
        // Gamma 1 / 1.35 for rich, deep Japan Color print density (prevents pale/washed out colors)
        lut[i] = Math.round(Math.pow(i / 255, 1 / 1.35) * 255);
    }
    return lut;
})();

function convertCmykPixelsToRgb(
    rawC: Uint8Array,
    rawM: Uint8Array,
    rawY: Uint8Array,
    rawK: Uint8Array,
    outputData: Uint8ClampedArray,
    totalPixels: number,
    isPsd: boolean
) {
    for (let i = 0; i < totalPixels; i++) {
        // PSD format: 255 = 0% ink (White paper), 0 = 100% ink → invert
        // TIFF format: 0 = 0% ink (White paper), 255 = 100% ink → use directly
        const c = isPsd ? (255 - rawC[i]) / 255 : rawC[i] / 255;
        const m = isPsd ? (255 - rawM[i]) / 255 : rawM[i] / 255;
        const y = isPsd ? (255 - rawY[i]) / 255 : rawY[i] / 255;
        const k = isPsd ? (255 - rawK[i]) / 255 : rawK[i] / 255;

        const kFactor = 1 - k;

        let rLin = (1 - c) * kFactor - (0.04 * m * kFactor);
        let gLin = (1 - m) * kFactor - (0.10 * c * kFactor);
        let bLin = (1 - y) * kFactor - (0.20 * m * kFactor) - (0.05 * c * kFactor);

        if (rLin < 0) rLin = 0; else if (rLin > 1) rLin = 1;
        if (gLin < 0) gLin = 0; else if (gLin > 1) gLin = 1;
        if (bLin < 0) bLin = 0; else if (bLin > 1) bLin = 1;

        outputData[i * 4]     = GAMMA_LUT[Math.round(rLin * 255)]; // R
        outputData[i * 4 + 1] = GAMMA_LUT[Math.round(gLin * 255)]; // G
        outputData[i * 4 + 2] = GAMMA_LUT[Math.round(bLin * 255)]; // B
        outputData[i * 4 + 3] = 255;                                // A
    }
}

function decodeCmykPsdToCanvas(buffer: ArrayBuffer): HTMLCanvasElement | null {
    try {
        const view = new DataView(buffer);
        if (view.byteLength < 26) return null;
        if (view.getUint32(0) !== 0x38425053) return null; // '8BPS'

        const channels = view.getUint16(12);
        const height = view.getUint32(14);
        const width = view.getUint32(18);
        const depth = view.getUint16(22);
        const colorMode = view.getUint16(24);

        if (colorMode !== 4 || depth !== 8 || channels < 4) return null;

        const colorDataLen = view.getUint32(26);
        let offset = 30 + colorDataLen;
        if (offset + 4 > view.byteLength) return null;

        const imgResLen = view.getUint32(offset);
        offset += 4 + imgResLen;
        if (offset + 4 > view.byteLength) return null;

        const layerMaskLen = view.getUint32(offset);
        offset += 4 + layerMaskLen;
        if (offset + 2 > view.byteLength) return null;

        const compression = view.getUint16(offset);
        offset += 2;

        const totalPixels = width * height;
        const channelBuffers: Uint8Array[] = [
            new Uint8Array(totalPixels),
            new Uint8Array(totalPixels),
            new Uint8Array(totalPixels),
            new Uint8Array(totalPixels)
        ];

        if (compression === 0) {
            for (let ch = 0; ch < 4; ch++) {
                const len = Math.min(totalPixels, view.byteLength - offset);
                const bytes = new Uint8Array(buffer, offset, len);
                channelBuffers[ch].set(bytes);
                offset += totalPixels;
            }
        } else if (compression === 1) {
            const numLines = height * channels;
            const lineLengthsOffset = offset;
            const rleDataOffset = lineLengthsOffset + numLines * 2;
            let currentRleOffset = rleDataOffset;

            for (let ch = 0; ch < channels; ch++) {
                for (let row = 0; row < height; row++) {
                    const lineIdx = ch * height + row;
                    const lineLen = view.getUint16(lineLengthsOffset + lineIdx * 2);
                    
                    if (ch < 4) {
                        const rowOut = channelBuffers[ch].subarray(row * width, (row + 1) * width);
                        let outIdx = 0;
                        let srcIdx = currentRleOffset;
                        const endRle = currentRleOffset + lineLen;

                        while (srcIdx < endRle && outIdx < width) {
                            let n = view.getInt8(srcIdx++);
                            if (n >= 0) {
                                const count = Math.min(n + 1, width - outIdx, endRle - srcIdx);
                                for (let i = 0; i < count; i++) {
                                    rowOut[outIdx++] = view.getUint8(srcIdx++);
                                }
                            } else if (n > -128) {
                                const count = Math.min(-n + 1, width - outIdx);
                                const val = view.getUint8(srcIdx++);
                                for (let i = 0; i < count; i++) {
                                    rowOut[outIdx++] = val;
                                }
                            }
                        }
                    }
                    currentRleOffset += lineLen;
                }
            }
        } else {
            return null;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        const imgData = ctx.createImageData(width, height);
        convertCmykPixelsToRgb(
            channelBuffers[0],
            channelBuffers[1],
            channelBuffers[2],
            channelBuffers[3],
            imgData.data,
            totalPixels,
            true
        );

        ctx.putImageData(imgData, 0, 0);
        return canvas;
    } catch {
        return null;
    }
}

/**
 * Loads an image or PSD into an HTMLCanvasElement
 */
async function loadImageToCanvas(file: File): Promise<{ canvas: HTMLCanvasElement; wasCmyk: boolean }> {
    const ext = file.name.toLowerCase();
    let wasCmyk = false;

    if (ext.endsWith('.psd')) {
        const buffer = await file.arrayBuffer();
        let psd: any = null;
        let directHeader = parsePsdHeaderDirectly(buffer);

        try {
            psd = readPsd(buffer, { skipLayerImageData: true });
        } catch (e) {
            // CMYK PSD or unsupported color mode rendering fallback
        }

        if (psd && psd.canvas) {
            if (psd.colorMode === 4) wasCmyk = true;
            return { canvas: psd.canvas as HTMLCanvasElement, wasCmyk };
        }

        // Attempt decoding CMYK RLE PackBits to RGB canvas
        const cmykCanvas = decodeCmykPsdToCanvas(buffer);
        if (cmykCanvas) {
            return { canvas: cmykCanvas, wasCmyk: true };
        }

        const canvas = document.createElement('canvas');
        const w = psd ? psd.width : (directHeader ? directHeader.width : 0);
        const h = psd ? psd.height : (directHeader ? directHeader.height : 0);
        if (directHeader?.colorMode === 4) wasCmyk = true;

        if (w > 0 && h > 0) {
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, w, h);
            }
            return { canvas, wasCmyk };
        }

        throw new Error("パソコンのキャンバスデータを取得できませんでした。");
    }

    if (ext.endsWith('.tif') || ext.endsWith('.tiff')) {
        const buffer = await file.arrayBuffer();
        const ifds = UTIF.decode(buffer);
        if (!ifds || ifds.length === 0) throw new Error("TIFFのデコードに失敗しました。");
        const ifd = ifds[0];
        UTIF.decodeImage(buffer, ifd);

        const canvas = document.createElement('canvas');
        canvas.width = ifd.width;
        canvas.height = ifd.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error("Canvas contextの作成に失敗しました。");

        const imgData = ctx.createImageData(ifd.width, ifd.height);
        const ifdObj: any = ifd;
        // UTIFのタグ値は配列で格納される: ifd.t262 = [5] (CMYK), [2] (RGB) etc.
        const photometric = ifdObj.t262 && Array.isArray(ifdObj.t262) ? ifdObj.t262[0] : ifdObj.t262;
        const samplesPerPixel = ifdObj.t277 && Array.isArray(ifdObj.t277) ? ifdObj.t277[0] : ifdObj.t277;
        const isCmyk = photometric === 5 || samplesPerPixel === 4;

        if (isCmyk) {
            wasCmyk = true;
            const totalPixels = ifd.width * ifd.height;
            const raw = ifd.data;
            if (raw && raw.length >= totalPixels * 4) {
                const c = new Uint8Array(totalPixels);
                const m = new Uint8Array(totalPixels);
                const y = new Uint8Array(totalPixels);
                const k = new Uint8Array(totalPixels);

                for (let i = 0; i < totalPixels; i++) {
                    c[i] = raw[i * 4];
                    m[i] = raw[i * 4 + 1];
                    y[i] = raw[i * 4 + 2];
                    k[i] = raw[i * 4 + 3];
                }

                // TIFF CMYK: 0=インクなし（白）、255=インク100% （標準TIFF形式）
                convertCmykPixelsToRgb(c, m, y, k, imgData.data, totalPixels, false);
            } else {
                const rgba = UTIF.toRGBA8(ifd);
                imgData.data.set(rgba);
            }
        } else {
            const rgba = UTIF.toRGBA8(ifd);
            imgData.data.set(rgba);
        }

        ctx.putImageData(imgData, 0, 0);
        return { canvas, wasCmyk };
    }

    return new Promise((resolve, reject) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                ctx.drawImage(img, 0, 0);
                URL.revokeObjectURL(url);
                resolve({ canvas, wasCmyk: false });
            } else {
                URL.revokeObjectURL(url);
                reject(new Error("キャンバスコンテキストの取得に失敗しました。"));
            }
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error("画像の読み込みに失敗しました。"));
        };
        img.src = url;
    });
}

/**
 * Resizes an image file based on general options
 */
export async function resizeImageFile(
    file: File,
    options: ResizerOptions
): Promise<ResizedFileResult> {
    const { canvas: sourceCanvas, wasCmyk } = await loadImageToCanvas(file);
    const origW = sourceCanvas.width;
    const origH = sourceCanvas.height;

    let targetW = origW;
    let targetH = origH;

    if (options.mode === 'height' && options.targetValue > 0) {
        targetH = options.targetValue;
        targetW = Math.max(1, Math.round(origW * (targetH / origH)));
    } else if (options.mode === 'width' && options.targetValue > 0) {
        targetW = options.targetValue;
        targetH = Math.max(1, Math.round(origH * (targetW / origW)));
    } else if (options.mode === 'longest' && options.targetValue > 0) {
        const longest = Math.max(origW, origH);
        if (longest > 0) {
            const scale = options.targetValue / longest;
            targetW = Math.max(1, Math.round(origW * scale));
            targetH = Math.max(1, Math.round(origH * scale));
        }
    } else if (options.mode === 'scale' && options.targetValue > 0) {
        const scale = options.targetValue / 100.0;
        targetW = Math.max(1, Math.round(origW * scale));
        targetH = Math.max(1, Math.round(origH * scale));
    }

    let finalCanvas = sourceCanvas;

    if (targetW !== origW || targetH !== origH) {
        const resizedCanvas = document.createElement('canvas');
        resizedCanvas.width = targetW;
        resizedCanvas.height = targetH;

        await picaInstance.resize(sourceCanvas, resizedCanvas, {
            filter: 'lanczos3',
            quality: 3
        });
        finalCanvas = resizedCanvas;
    }

    // Prepare white background if outputting JPG
    if (options.outputFormat === 'jpg') {
        const bgCanvas = document.createElement('canvas');
        bgCanvas.width = finalCanvas.width;
        bgCanvas.height = finalCanvas.height;
        const ctx = bgCanvas.getContext('2d');
        if (ctx) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, bgCanvas.width, bgCanvas.height);
            ctx.drawImage(finalCanvas, 0, 0);
            finalCanvas = bgCanvas;
        }
    }

    let mimeType = 'image/jpeg';
    let extName = 'jpg';
    if (options.outputFormat === 'png') {
        mimeType = 'image/png';
        extName = 'png';
    } else if (options.outputFormat === 'webp') {
        mimeType = 'image/webp';
        extName = 'webp';
    }

    const blob = await picaInstance.toBlob(finalCanvas, mimeType, options.jpegQuality);

    const stem = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
    const outputFilename = `${stem}.${extName}`;

    let presetInfo = `${origW}×${origH} ➜ ${finalCanvas.width}×${finalCanvas.height}`;

    return {
        originalFilename: file.name,
        outputFilename,
        blob,
        presetInfo,
        outputSize: [finalCanvas.width, finalCanvas.height],
        wasCmyk
    };
}
