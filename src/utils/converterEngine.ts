import { readPsd } from 'ag-psd';
import pica from 'pica';
import UTIF from 'utif';

const picaInstance = pica();

export type ConverterOptions = {
    targetHeight: number; // 0 means keep original finished size
    jpegQuality: number;  // 0.1 to 1.0 (e.g. 0.93)
    spreadMode: 'recombine' | 'split' | 'crop_only' | 'both';
    enableAntiMoire: boolean; // Gaussian blur filter for 1-bit / mono downscaling
};

export type ConvertedFileResult = {
    originalFilename: string;
    outputFilename: string;
    blob: Blob;
    presetInfo: string;
    outputSize: [number, number];
    wasCmyk?: boolean; // CMYKソースから変換された場合true
};

// 600DPI / 350DPI 仕上がり＆プリセットテーブル
const TOLERANCE = 5;

function isWithinTol(size1: [number, number], size2: [number, number], tol = TOLERANCE) {
    return Math.abs(size1[0] - size2[0]) <= tol && Math.abs(size1[1] - size2[1]) <= tol;
}

type SpreadMatch = {
    presetName: string;
    targetCrop: [number, number];
    splitRecombine: boolean;
    singleCrop: [number, number] | null;
    isSpread: boolean;
};

function matchConverterPreset(w: number, h: number): SpreadMatch | null {
    const isLandscape = w > h;
    const currentSize: [number, number] = [w, h];

    if (!isLandscape) {
        // 600DPI 単ページ
        if (isWithinTol(currentSize, [4299, 6071])) return { presetName: "600dpi B5仕上がり", targetCrop: [4299, 6071], splitRecombine: false, singleCrop: null, isSpread: false };
        if (isWithinTol(currentSize, [4441, 6213])) return { presetName: "600dpi B5+3mm", targetCrop: [4299, 6071], splitRecombine: false, singleCrop: null, isSpread: false };
        if (isWithinTol(currentSize, [4535, 6307])) return { presetName: "600dpi B5+5mm", targetCrop: [4299, 6071], splitRecombine: false, singleCrop: null, isSpread: false };
        if (isWithinTol(currentSize, [4961, 7016])) return { presetName: "600dpi A4(B5本文用)", targetCrop: [4299, 6071], splitRecombine: false, singleCrop: null, isSpread: false };

        // 350DPI 単ページ
        if (isWithinTol(currentSize, [2508, 3541])) return { presetName: "350dpi B5仕上がり", targetCrop: [2508, 3541], splitRecombine: false, singleCrop: null, isSpread: false };
        if (isWithinTol(currentSize, [2591, 3624])) return { presetName: "350dpi B5+3mm", targetCrop: [2508, 3541], splitRecombine: false, singleCrop: null, isSpread: false };
        if (isWithinTol(currentSize, [2646, 3679])) return { presetName: "350dpi B5+5mm", targetCrop: [2508, 3541], splitRecombine: false, singleCrop: null, isSpread: false };
        if (isWithinTol(currentSize, [2894, 4093])) return { presetName: "350dpi A4(B5本文用)", targetCrop: [2508, 3541], splitRecombine: false, singleCrop: null, isSpread: false };
    } else {
        // 600DPI 見開き
        if (isWithinTol(currentSize, [8598, 6071])) return { presetName: "600dpi B5見開き仕上がり", targetCrop: [8598, 6071], splitRecombine: false, singleCrop: [4299, 6071], isSpread: true };
        if (isWithinTol(currentSize, [8740, 6213])) return { presetName: "600dpi B5見開き+外周3mm", targetCrop: [8598, 6071], splitRecombine: false, singleCrop: [4299, 6071], isSpread: true };
        if (isWithinTol(currentSize, [8811, 6213])) return { presetName: "600dpi B5見開き+ノド1つ3mm", targetCrop: [8598, 6071], splitRecombine: true, singleCrop: [4299, 6071], isSpread: true };
        if (isWithinTol(currentSize, [8882, 6213])) return { presetName: "600dpi B5見開き+2P連結3mm", targetCrop: [8598, 6071], splitRecombine: true, singleCrop: [4299, 6071], isSpread: true };
        if (isWithinTol(currentSize, [8835, 6307])) return { presetName: "600dpi B5見開き+外周5mm", targetCrop: [8598, 6071], splitRecombine: false, singleCrop: [4299, 6071], isSpread: true };
        if (isWithinTol(currentSize, [8952, 6307])) return { presetName: "600dpi B5見開き+ノド1つ5mm", targetCrop: [8598, 6071], splitRecombine: true, singleCrop: [4299, 6071], isSpread: true };
        if (isWithinTol(currentSize, [9070, 6307])) return { presetName: "600dpi B5見開き+2P連結5mm", targetCrop: [8598, 6071], splitRecombine: true, singleCrop: [4299, 6071], isSpread: true };
        if (isWithinTol(currentSize, [9921, 7016])) return { presetName: "600dpi A4見開き/A3(B5本文用)", targetCrop: [8598, 6071], splitRecombine: true, singleCrop: [4299, 6071], isSpread: true };

        // 350DPI 見開き
        if (isWithinTol(currentSize, [5016, 3541])) return { presetName: "350dpi B5見開き仕上がり", targetCrop: [5016, 3541], splitRecombine: false, singleCrop: [2508, 3541], isSpread: true };
        if (isWithinTol(currentSize, [5098, 3624])) return { presetName: "350dpi B5見開き+外周3mm", targetCrop: [5016, 3541], splitRecombine: false, singleCrop: [2508, 3541], isSpread: true };
        if (isWithinTol(currentSize, [5140, 3624])) return { presetName: "350dpi B5見開き+ノド1つ3mm", targetCrop: [5016, 3541], splitRecombine: true, singleCrop: [2508, 3541], isSpread: true };
        if (isWithinTol(currentSize, [5182, 3624])) return { presetName: "350dpi B5見開き+2P連結3mm", targetCrop: [5016, 3541], splitRecombine: true, singleCrop: [2508, 3541], isSpread: true };
        if (isWithinTol(currentSize, [5154, 3679])) return { presetName: "350dpi B5見開き+外周5mm", targetCrop: [5016, 3541], splitRecombine: false, singleCrop: [2508, 3541], isSpread: true };
        if (isWithinTol(currentSize, [5223, 3679])) return { presetName: "350dpi B5見開き+ノド1つ5mm", targetCrop: [5016, 3541], splitRecombine: true, singleCrop: [2508, 3541], isSpread: true };
        if (isWithinTol(currentSize, [5292, 3679])) return { presetName: "350dpi B5見開き+2P連結5mm", targetCrop: [5016, 3541], splitRecombine: true, singleCrop: [2508, 3541], isSpread: true };
        if (isWithinTol(currentSize, [5787, 4093])) return { presetName: "350dpi A4見開き/A3(B5本文用)", targetCrop: [5016, 3541], splitRecombine: true, singleCrop: [2508, 3541], isSpread: true };
    }
    return null;
}

// Canvas中央クロップ
function cropCanvasCenter(sourceCanvas: HTMLCanvasElement, cropW: number, cropH: number): HTMLCanvasElement {
    const sw = sourceCanvas.width;
    const sh = sourceCanvas.height;

    if (sw < cropW || sh < cropH) return sourceCanvas;

    const left = Math.floor((sw - cropW) / 2);
    const top = Math.floor((sh - cropH) / 2);

    const dest = document.createElement('canvas');
    dest.width = cropW;
    dest.height = cropH;
    const ctx = dest.getContext('2d');
    if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, cropW, cropH);
        ctx.drawImage(sourceCanvas, left, top, cropW, cropH, 0, 0, cropW, cropH);
    }
    return dest;
}

// 見開き画像の左右分割＆ノド除去＆再結合
function splitCropAndRecombine(sourceCanvas: HTMLCanvasElement, singleW: number, singleH: number): HTMLCanvasElement {
    const sw = sourceCanvas.width;
    const sh = sourceCanvas.height;
    const halfW = Math.floor(sw / 2);

    // 左半分のクロップ
    const leftCanvas = document.createElement('canvas');
    leftCanvas.width = halfW;
    leftCanvas.height = sh;
    const lCtx = leftCanvas.getContext('2d');
    if (lCtx) {
        lCtx.fillStyle = '#ffffff';
        lCtx.fillRect(0, 0, halfW, sh);
        lCtx.drawImage(sourceCanvas, 0, 0, halfW, sh, 0, 0, halfW, sh);
    }
    const leftCropped = cropCanvasCenter(leftCanvas, singleW, singleH);

    // 右半分のクロップ
    const rightCanvas = document.createElement('canvas');
    rightCanvas.width = sw - halfW;
    rightCanvas.height = sh;
    const rCtx = rightCanvas.getContext('2d');
    if (rCtx) {
        rCtx.fillStyle = '#ffffff';
        rCtx.fillRect(0, 0, sw - halfW, sh);
        rCtx.drawImage(sourceCanvas, halfW, 0, sw - halfW, sh, 0, 0, sw - halfW, sh);
    }
    const rightCropped = cropCanvasCenter(rightCanvas, singleW, singleH);

    // 再結合
    const recombined = document.createElement('canvas');
    recombined.width = singleW * 2;
    recombined.height = singleH;
    const recCtx = recombined.getContext('2d');
    if (recCtx) {
        recCtx.drawImage(leftCropped, 0, 0);
        recCtx.drawImage(rightCropped, singleW, 0);
    }
    return recombined;
}

// 見開き画像を左右2つの独立した1Pキャンバスへ分割
function splitToTwoPages(sourceCanvas: HTMLCanvasElement, singleW: number, singleH: number): [HTMLCanvasElement, HTMLCanvasElement] {
    const sw = sourceCanvas.width;
    const sh = sourceCanvas.height;
    const halfW = Math.floor(sw / 2);

    const leftCanvas = document.createElement('canvas');
    leftCanvas.width = halfW;
    leftCanvas.height = sh;
    const lCtx = leftCanvas.getContext('2d');
    if (lCtx) {
        lCtx.fillStyle = '#ffffff';
        lCtx.fillRect(0, 0, halfW, sh);
        lCtx.drawImage(sourceCanvas, 0, 0, halfW, sh, 0, 0, halfW, sh);
    }

    const rightCanvas = document.createElement('canvas');
    rightCanvas.width = sw - halfW;
    rightCanvas.height = sh;
    const rCtx = rightCanvas.getContext('2d');
    if (rCtx) {
        rCtx.fillStyle = '#ffffff';
        rCtx.fillRect(0, 0, sw - halfW, sh);
        rCtx.drawImage(sourceCanvas, halfW, 0, sw - halfW, sh, 0, 0, sw - halfW, sh);
    }

    return [
        cropCanvasCenter(leftCanvas, singleW, singleH),
        cropCanvasCenter(rightCanvas, singleW, singleH)
    ];
}

// Canvasの白背景化 & モアレ軽減ぼかし & 高品質リサイズ (pica.js)
async function resizeCanvasToJpgBlob(
    canvas: HTMLCanvasElement,
    targetHeight: number,
    jpegQuality: number,
    enableAntiMoire: boolean
): Promise<{ blob: Blob; size: [number, number] }> {
    let finalCanvas = canvas;

    // モアレ軽減ガウスぼかし (ローパスフィルタ)
    if (enableAntiMoire) {
        const blurredCanvas = document.createElement('canvas');
        blurredCanvas.width = canvas.width;
        blurredCanvas.height = canvas.height;
        const bCtx = blurredCanvas.getContext('2d');
        if (bCtx) {
            bCtx.fillStyle = '#ffffff';
            bCtx.fillRect(0, 0, canvas.width, canvas.height);
            bCtx.filter = 'blur(0.8px)';
            bCtx.drawImage(canvas, 0, 0);
            finalCanvas = blurredCanvas;
        }
    }

    const curW = finalCanvas.width;
    const curH = finalCanvas.height;

    if (targetHeight > 0 && curH !== targetHeight) {
        const scale = targetHeight / curH;
        const newW = Math.max(1, Math.round(curW * scale));
        const newH = targetHeight;

        const resizedCanvas = document.createElement('canvas');
        resizedCanvas.width = newW;
        resizedCanvas.height = newH;

        await picaInstance.resize(finalCanvas, resizedCanvas, {
            filter: 'lanczos3',
            quality: 3
        });
        finalCanvas = resizedCanvas;
    }

    const blob = await picaInstance.toBlob(finalCanvas, 'image/jpeg', jpegQuality);
    return {
        blob,
        size: [finalCanvas.width, finalCanvas.height]
    };
}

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

        // Japan Color 2001 Coated ink absorption & spectral crosstalk matrix
        let rLin = (1 - c) * kFactor - (0.04 * m * kFactor);
        let gLin = (1 - m) * kFactor - (0.10 * c * kFactor);
        let bLin = (1 - y) * kFactor - (0.20 * m * kFactor) - (0.05 * c * kFactor);

        if (rLin < 0) rLin = 0; else if (rLin > 1) rLin = 1;
        if (gLin < 0) gLin = 0; else if (gLin > 1) gLin = 1;
        if (bLin < 0) bLin = 0; else if (bLin > 1) bLin = 1;

        // Rich Japan Color gamma curve
        outputData[i * 4]     = GAMMA_LUT[Math.round(rLin * 255)]; // R
        outputData[i * 4 + 1] = GAMMA_LUT[Math.round(gLin * 255)]; // G
        outputData[i * 4 + 2] = GAMMA_LUT[Math.round(bLin * 255)]; // B
        outputData[i * 4 + 3] = 255;                                // A
    }
}

// TIFF画像をCanvasにロード (UTIF.js + Japan Color 2001 CMYK Matrix)
export async function loadTiffCanvas(buffer: ArrayBuffer): Promise<HTMLCanvasElement> {
    const ifds = UTIF.decode(buffer);
    if (!ifds || ifds.length === 0) {
        throw new Error("TIFFのデコードに失敗しました。");
    }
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
    return canvas;
}

export function decodeCmykPsdToCanvas(buffer: ArrayBuffer): HTMLCanvasElement | null {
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

export async function convertFileToJpg(
    file: File,
    options: ConverterOptions
): Promise<ConvertedFileResult[]> {
    let sourceCanvas = document.createElement('canvas');

    let wasCmyk = false;

    if (file.name.toLowerCase().endsWith('.psd')) {
        const buffer = await file.arrayBuffer();
        let psd: any = null;
        let directHeader = parsePsdHeaderDirectly(buffer);

        try {
            psd = readPsd(buffer, { skipLayerImageData: true });
        } catch (e) {
            // CMYK PSD or unsupported color mode rendering fallback
        }

        if (psd && psd.canvas) {
            sourceCanvas = psd.canvas as HTMLCanvasElement;
            if (psd.colorMode === 4) wasCmyk = true;
        } else {
            // Attempt decoding CMYK RLE PackBits to RGB canvas
            const cmykCanvas = decodeCmykPsdToCanvas(buffer);
            if (cmykCanvas) {
                sourceCanvas = cmykCanvas;
                wasCmyk = true;
            } else if (psd) {
                sourceCanvas.width = psd.width;
                sourceCanvas.height = psd.height;
                const ctx = sourceCanvas.getContext('2d');
                if (ctx) {
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(0, 0, psd.width, psd.height);
                }
            } else if (directHeader) {
                sourceCanvas.width = directHeader.width;
                sourceCanvas.height = directHeader.height;
                if (directHeader.colorMode === 4) wasCmyk = true;
                const ctx = sourceCanvas.getContext('2d');
                if (ctx) {
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(0, 0, directHeader.width, directHeader.height);
                }
            } else {
                throw new Error("PSDヘッダーの解析に失敗しました");
            }
        }
    } else if (file.name.toLowerCase().endsWith('.tif') || file.name.toLowerCase().endsWith('.tiff')) {
        const buffer = await file.arrayBuffer();
        // CMYKチェック (decodeImage前にタグ確認)
        const ifdsCheck = UTIF.decode(buffer);
        if (ifdsCheck && ifdsCheck.length > 0) {
            const ifdObj: any = ifdsCheck[0];
            const photometric = ifdObj.t262 && Array.isArray(ifdObj.t262) ? ifdObj.t262[0] : ifdObj.t262;
            if (photometric === 5) wasCmyk = true;
        }
        // loadTiffCanvas でカスタムCMYKマトリクス変換を通す
        sourceCanvas = await loadTiffCanvas(buffer);
    } else {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const i = new Image();
            i.onload = () => resolve(i);
            i.onerror = () => reject(new Error("画像の読み込みに失敗しました"));
            i.src = URL.createObjectURL(file);
        });

        sourceCanvas.width = img.width;
        sourceCanvas.height = img.height;
        const ctx = sourceCanvas.getContext('2d');
        if (ctx) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, img.width, img.height);
            ctx.drawImage(img, 0, 0);
        }
        URL.revokeObjectURL(img.src);
    }

    const matched = matchConverterPreset(sourceCanvas.width, sourceCanvas.height);
    let presetInfo = matched ? matched.presetName : "自由サイズ";
    const stem = file.name.replace(/\.[^/.]+$/, "");

    const results: ConvertedFileResult[] = [];

    if (matched && matched.isSpread) {
        const { targetCrop, splitRecombine, singleCrop } = matched;
        const singleW = singleCrop ? singleCrop[0] : Math.floor(targetCrop[0] / 2);
        const singleH = singleCrop ? singleCrop[1] : targetCrop[1];

        if (options.spreadMode === 'both') {
            // 1. 見開き再結合 (またはクロップ)
            let recombinedCanvas: HTMLCanvasElement;
            if (splitRecombine && singleCrop) {
                recombinedCanvas = splitCropAndRecombine(sourceCanvas, singleW, singleH);
            } else {
                recombinedCanvas = cropCanvasCenter(sourceCanvas, targetCrop[0], targetCrop[1]);
            }
            const resSpread = await resizeCanvasToJpgBlob(recombinedCanvas, options.targetHeight, options.jpegQuality, options.enableAntiMoire);
            results.push({
                originalFilename: file.name,
                outputFilename: `${stem}_spread.jpg`,
                blob: resSpread.blob,
                presetInfo: `${presetInfo} (見開き結合)`,
                outputSize: resSpread.size,
                wasCmyk
            });

            // 2. 左右2ページ分割
            const [pageLeft, pageRight] = splitToTwoPages(sourceCanvas, singleW, singleH);
            const resLeft = await resizeCanvasToJpgBlob(pageLeft, options.targetHeight, options.jpegQuality, options.enableAntiMoire);
            const resRight = await resizeCanvasToJpgBlob(pageRight, options.targetHeight, options.jpegQuality, options.enableAntiMoire);

            results.push({
                originalFilename: file.name,
                outputFilename: `${stem}_L.jpg`,
                blob: resLeft.blob,
                presetInfo: `${presetInfo} (左ページ)`,
                outputSize: resLeft.size
            });

            results.push({
                originalFilename: file.name,
                outputFilename: `${stem}_R.jpg`,
                blob: resRight.blob,
                presetInfo: `${presetInfo} (右ページ)`,
                outputSize: resRight.size
            });
        } else if (options.spreadMode === 'split') {
            // 左右2ページに分割出力
            const [pageLeft, pageRight] = splitToTwoPages(sourceCanvas, singleW, singleH);
            const resLeft = await resizeCanvasToJpgBlob(pageLeft, options.targetHeight, options.jpegQuality, options.enableAntiMoire);
            const resRight = await resizeCanvasToJpgBlob(pageRight, options.targetHeight, options.jpegQuality, options.enableAntiMoire);

            results.push({
                originalFilename: file.name,
                outputFilename: `${stem}_L.jpg`,
                blob: resLeft.blob,
                presetInfo: `${presetInfo} (左ページ)`,
                outputSize: resLeft.size,
                wasCmyk
            });

            results.push({
                originalFilename: file.name,
                outputFilename: `${stem}_R.jpg`,
                blob: resRight.blob,
                presetInfo: `${presetInfo} (右ページ)`,
                outputSize: resRight.size,
                wasCmyk
            });
        } else if (options.spreadMode === 'recombine' && splitRecombine && singleCrop) {
            // ノド除去・見開き再結合
            const recombined = splitCropAndRecombine(sourceCanvas, singleW, singleH);
            const res = await resizeCanvasToJpgBlob(recombined, options.targetHeight, options.jpegQuality, options.enableAntiMoire);
            results.push({
                originalFilename: file.name,
                outputFilename: `${stem}.jpg`,
                blob: res.blob,
                presetInfo: `${presetInfo} (ノド除去結合)`,
                outputSize: res.size,
                wasCmyk
            });
        } else {
            // 中央仕上がりクロップのみ
            const cropped = cropCanvasCenter(sourceCanvas, targetCrop[0], targetCrop[1]);
            const res = await resizeCanvasToJpgBlob(cropped, options.targetHeight, options.jpegQuality, options.enableAntiMoire);
            results.push({
                originalFilename: file.name,
                outputFilename: `${stem}.jpg`,
                blob: res.blob,
                presetInfo: `${presetInfo} (クロップ)`,
                outputSize: res.size,
                wasCmyk
            });
        }
    } else {
        // 単ページ原稿
        let cropped = sourceCanvas;
        if (matched) {
            cropped = cropCanvasCenter(sourceCanvas, matched.targetCrop[0], matched.targetCrop[1]);
        }
        const res = await resizeCanvasToJpgBlob(cropped, options.targetHeight, options.jpegQuality, options.enableAntiMoire);
        results.push({
            originalFilename: file.name,
            outputFilename: `${stem}.jpg`,
            blob: res.blob,
            presetInfo: matched ? `${presetInfo} (仕上がりクロップ)` : "クロップなし",
            outputSize: res.size,
            wasCmyk
        });
    }

    return results;
}
