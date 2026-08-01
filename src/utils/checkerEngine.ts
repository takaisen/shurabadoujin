import { readPsd } from 'ag-psd';
import UTIF from 'utif';
import { loadTiffCanvas, decodeCmykPsdToCanvas } from './converterEngine';

const TOLERANCE = 5;

type PresetInfo = [string, [number, number]];
type PresetList = PresetInfo[];

// --- 350DPI グループ ---
const PRESETS_350DPI_SINGLE: PresetList = [
    ["B5ピッタリ (仕上がり)", [2508, 3541]],
    ["B5+3mm 塗り足し", [2591, 3624]],
    ["B5+5mm 塗り足し", [2646, 3679]],
    ["A4用紙 (B5本文用・トンボ付き原稿)", [2894, 4093]],
];

const PRESETS_350DPI_SPREAD: PresetList = [
    ["B5見開きピッタリ (塗り足しなし)", [5016, 3541]],
    ["B5見開き+3mm (外周のみ / ノド削りあり)", [5098, 3624]],
    ["B5見開き+3mm (ノド片側1つ+外周)", [5140, 3624]],
    ["B5見開き+3mm (ノド両側2つ+外周 / ノド削りなし)", [5182, 3624]],
    ["B5見開き+5mm (外周のみ / ノド削りあり)", [5154, 3679]],
    ["B5見開き+5mm (ノド片側1つ+外周)", [5223, 3679]],
    ["B5見開き+5mm (ノド両側2つ+外周 / ノド削りなし)", [5292, 3679]],
    ["A4見開き/A3用紙 (B5見開き用・トンボ付き原稿)", [5787, 4093]],
];

// --- 600DPI グループ ---
const PRESETS_600DPI_SINGLE: PresetList = [
    ["B5ピッタリ (仕上がり)", [4299, 6071]],
    ["B5+3mm 塗り足し", [4441, 6213]],
    ["B5+5mm 塗り足し", [4535, 6307]],
    ["A4用紙 (B5本文用・トンボ付き原稿)", [4961, 7016]],
];

const PRESETS_600DPI_SPREAD: PresetList = [
    ["B5見開きピッタリ (塗り足しなし)", [8598, 6071]],
    ["B5見開き+3mm (外周のみ / ノド削りあり)", [8740, 6213]],
    ["B5見開き+3mm (ノド片側1つ+外周)", [8811, 6213]],
    ["B5見開き+3mm (ノド両側2つ+外周 / ノド削りなし)", [8882, 6213]],
    ["B5見開き+5mm (外周のみ / ノド削りあり)", [8835, 6307]],
    ["B5見開き+5mm (ノド片側1つ+外周)", [8952, 6307]],
    ["B5見開き+5mm (ノド両側2つ+外周 / ノド削りなし)", [9070, 6307]],
    ["A4見開き/A3用紙 (B5見開き用・トンボ付き原稿)", [9921, 7016]],
];

// ミリメートル単位の標準用紙規格寸法 (mm)
const PRESET_MM_SIZES: PresetList = [
    ["B5ピッタリ (仕上がり)", [182.0, 257.0]],
    ["B5+3mm 塗り足し", [188.0, 263.0]],
    ["B5+5mm 塗り足し", [192.0, 267.0]],
    ["A4用紙 (B5本文用・トンボ付き原稿)", [210.0, 297.0]],
    ["B5見開きピッタリ (塗り足しなし)", [364.0, 257.0]],
    ["B5見開き+3mm (外周のみ)", [370.0, 263.0]],
    ["B5見開き+3mm (ノド片側1つ+外周)", [373.0, 263.0]],
    ["B5見開き+3mm (ノド両側2つ+外周)", [376.0, 263.0]],
    ["B5見開き+5mm (外周のみ)", [374.0, 267.0]],
    ["B5見開き+5mm (ノド片側1つ+外周)", [379.0, 267.0]],
    ["B5見開き+5mm (ノド両側2つ+外周)", [384.0, 267.0]],
    ["A4見開き/A3用紙 (B5見開き用・トンボ付き原稿)", [420.0, 297.0]],
];

export type ValidationMessage = {
    level: "ERROR" | "WARN" | "INFO" | "OK";
    text: string;
};

export type ValidationResult = {
    status: "ERROR" | "WARN" | "INFO" | "OK";
    filename: string;
    size: [number, number];
    preset_info: string;
    messages: ValidationMessage[];
    error: string | null;
    previewUrl?: string;
    colorMode?: 'color' | 'color-gray' | 'color-binary' | 'grayscale' | 'binary' | 'cmyk';
};

function isWithinTolerance(size1: [number, number], size2: [number, number], tol = TOLERANCE) {
    return Math.abs(size1[0] - size2[0]) <= tol && Math.abs(size1[1] - size2[1]) <= tol;
}

function createPreviewDataUrl(source: HTMLCanvasElement | HTMLImageElement): string {
    try {
        const srcW = source instanceof HTMLCanvasElement ? source.width : source.naturalWidth || source.width;
        const srcH = source instanceof HTMLCanvasElement ? source.height : source.naturalHeight || source.height;
        if (!srcW || !srcH) return '';

        const maxDim = 800;
        const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
        const w = Math.round(srcW * scale);
        const h = Math.round(srcH * scale);

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return '';

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(source, 0, 0, w, h);
        return canvas.toDataURL('image/jpeg', 0.80);
    } catch {
        return '';
    }
}

export function matchPresetSize(w: number, h: number): { dpi: number; name: string } | null {
    const isLandscape = w > h;
    const currentSize: [number, number] = [w, h];

    if (!isLandscape) {
        for (const [name, target] of PRESETS_600DPI_SINGLE) {
            if (isWithinTolerance(currentSize, target)) return { dpi: 600, name: `600dpi ${name}` };
        }
        for (const [name, target] of PRESETS_350DPI_SINGLE) {
            if (isWithinTolerance(currentSize, target)) return { dpi: 350, name: `350dpi ${name}` };
        }
    } else {
        for (const [name, target] of PRESETS_600DPI_SPREAD) {
            if (isWithinTolerance(currentSize, target)) return { dpi: 600, name: `600dpi ${name}` };
        }
        for (const [name, target] of PRESETS_350DPI_SPREAD) {
            if (isWithinTolerance(currentSize, target)) return { dpi: 350, name: `350dpi ${name}` };
        }
    }

    const reversedSize: [number, number] = [h, w];
    if (isLandscape) {
        for (const [name, target] of PRESETS_600DPI_SINGLE) {
            if (isWithinTolerance(reversedSize, target)) return { dpi: 600, name: `600dpi ${name} (横長)` };
        }
        for (const [name, target] of PRESETS_350DPI_SINGLE) {
            if (isWithinTolerance(reversedSize, target)) return { dpi: 350, name: `350dpi ${name} (横長)` };
        }
    } else {
        for (const [name, target] of PRESETS_600DPI_SPREAD) {
            if (isWithinTolerance(reversedSize, target)) return { dpi: 600, name: `600dpi ${name} (縦長)` };
        }
        for (const [name, target] of PRESETS_350DPI_SPREAD) {
            if (isWithinTolerance(reversedSize, target)) return { dpi: 350, name: `350dpi ${name} (縦長)` };
        }
    }

    return null;
}

export function guessNonstandardPreset(w: number, h: number): string | null {
    let bestMatch: string | null = null;
    let minDiff = 999.0;

    for (const [name, [mmW, mmH]] of PRESET_MM_SIZES) {
        const isImageLandscape = w > h;
        const isPresetLandscape = mmW > mmH;
        let mmWCheck = mmW;
        let mmHCheck = mmH;

        if (isImageLandscape !== isPresetLandscape) {
            mmWCheck = mmH;
            mmHCheck = mmW;
        }

        const dpiW = (w * 25.4) / mmWCheck;
        const dpiH = (h * 25.4) / mmHCheck;

        if (Math.abs(dpiW - dpiH) <= 5.0) {
            const avgDpi = (dpiW + dpiH) / 2.0;
            const candidates = [72, 96];
            const rounded25 = Math.round(avgDpi / 25.0) * 25;
            if (rounded25 > 0) candidates.push(rounded25);

            for (const candDpi of candidates) {
                const diff = Math.abs(avgDpi - candDpi);
                if (candDpi !== 350 && candDpi !== 600 && diff <= 8.0) {
                    if (diff < minDiff) {
                        minDiff = diff;
                        let note = "";
                        if (candDpi === 72) note = "Web表示用【72dpi】";
                        else if (candDpi === 96) note = "画面表示用【96dpi】";
                        else note = `【${candDpi}dpi】`;
                        bestMatch = `『${name}』を ${note}`;
                    }
                }
            }
        }
    }
    return bestMatch;
}

export async function checkImagePixels(imgElement: HTMLImageElement | HTMLCanvasElement): Promise<{
    hasColor: boolean;
    pureBilevel: boolean;
    hasTransparency: boolean;
    isSingleColor: boolean;
}> {
    return new Promise((resolve) => {
        const canvas = document.createElement("canvas");
        // サムネイルサイズに縮小 (iOS等のメモリ対策)
        const targetSize = 128;
        canvas.width = targetSize;
        canvas.height = targetSize;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        
        if (!ctx) {
            resolve({ hasColor: false, pureBilevel: false, hasTransparency: false, isSingleColor: false });
            return;
        }
        
        // 描画
        ctx.drawImage(imgElement, 0, 0, targetSize, targetSize);
        const imgData = ctx.getImageData(0, 0, targetSize, targetSize);
        const data = imgData.data;

        let colorPixelCount = 0;
        let grayPixelCount = 0;
        let hasTransparency = false;
        
        const firstPixel = { r: data[0], g: data[1], b: data[2], a: data[3] };
        let isSingleColor = true;

        for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i+1];
            const b = data[i+2];
            const a = data[i+3];

            if (a < 255) {
                hasTransparency = true;
            }

            if (Math.abs(r - g) > 12 || Math.abs(g - b) > 12 || Math.abs(r - b) > 12) {
                colorPixelCount++;
            }

            // 完全な白(255)と黒(0)以外の中間色(5〜250)のカウント
            if ((r >= 5 && r <= 250) || (g >= 5 && g <= 250) || (b >= 5 && b <= 250)) {
                grayPixelCount++;
            }

            if (r !== firstPixel.r || g !== firstPixel.g || b !== firstPixel.b || a !== firstPixel.a) {
                isSingleColor = false;
            }
        }

        resolve({
            hasColor: colorPixelCount > 10,
            pureBilevel: grayPixelCount < 5 && !isSingleColor, 
            hasTransparency,
            isSingleColor
        });
    });
}

// 簡易的なPNG解析ロジック（pHYsチャンクからの解像度取得）
async function extractPngDpi(file: File): Promise<number | null> {
    const buffer = await file.arrayBuffer();
    const view = new DataView(buffer);
    
    // PNG Header: 89 50 4E 47 0D 0A 1A 0A
    if (view.getUint32(0) !== 0x89504E47) return null;

    let offset = 8;
    while (offset < view.byteLength) {
        const length = view.getUint32(offset);
        const type = String.fromCharCode(
            view.getUint8(offset + 4),
            view.getUint8(offset + 5),
            view.getUint8(offset + 6),
            view.getUint8(offset + 7)
        );

        if (type === "pHYs" && length >= 9) {
            const xPpm = view.getUint32(offset + 8);
            const unit = view.getUint8(offset + 16);
            if (unit === 1 && xPpm > 0) { // 1 = meter
                const dpi = Math.round(xPpm * 0.0254);
                if (dpi > 0) return dpi;
            }
            break;
        }

        if (type === "IEND") break;
        offset += 12 + length;
    }
    return null;
}

function parsePsdHeaderDirectly(buffer: ArrayBuffer): { width: number; height: number; channels: number; depth: number; colorMode: number } | null {
    try {
        const view = new DataView(buffer);
        if (view.byteLength < 26) return null;
        if (view.getUint32(0) !== 0x38425053) return null; // '8BPS'
        
        const channels = view.getUint16(12);
        const height = view.getUint32(14);
        const width = view.getUint32(18);
        const depth = view.getUint16(22);
        const colorMode = view.getUint16(24);
        
        return { width, height, channels, depth, colorMode };
    } catch {
        return null;
    }
}

function readPsdResolutionDirectly(buffer: ArrayBuffer): number | null {
    try {
        const view = new DataView(buffer);
        if (view.byteLength < 30) return null;

        // Check 8BPS magic
        if (view.getUint32(0) !== 0x38425053) return null; // '8BPS'

        // Color data section length at offset 26
        const colorDataLen = view.getUint32(26);
        let offset = 30 + colorDataLen;

        if (offset + 4 > view.byteLength) return null;
        const imgResLen = view.getUint32(offset);
        offset += 4;

        const resEnd = offset + imgResLen;
        if (resEnd > view.byteLength) return null;

        while (offset < resEnd - 12) {
            // Check '8BIM' signature
            if (view.getUint32(offset) !== 0x3842494d) {
                offset += 1;
                continue;
            }

            const resId = view.getUint16(offset + 4);
            offset += 6;

            const nameLen = view.getUint8(offset);
            let namePaddedLen = nameLen + 1;
            if (namePaddedLen % 2 !== 0) namePaddedLen += 1;
            offset += namePaddedLen;

            if (offset + 4 > resEnd) break;

            const dataSize = view.getUint32(offset);
            offset += 4;

            const dataOffset = offset;
            let nextBlockOffset = offset + dataSize;
            if (dataSize % 2 !== 0) nextBlockOffset += 1;

            if (resId === 1005) { // ResolutionInfo
                if (dataOffset + 16 <= resEnd) {
                    const hResFixed = view.getUint32(dataOffset);
                    const hResUnit = view.getUint16(dataOffset + 4);
                    let hRes = hResFixed / 65536.0;
                    if (hResUnit === 2) { // 2 = pixels per cm
                        hRes *= 2.54;
                    }
                    if (hRes > 0) {
                        return Math.round(hRes);
                    }
                }
            }

            offset = nextBlockOffset;
        }
    } catch {
        // pass
    }
    return null;
}

export async function validateFile(file: File): Promise<ValidationResult> {
    const result: ValidationResult = {
        status: "OK",
        filename: file.name,
        size: [0, 0],
        preset_info: "解析中...",
        messages: [],
        error: null
    };

    const addMessage = (level: "ERROR" | "WARN" | "INFO" | "OK", text: string) => {
        result.messages.push({ level, text });
        if (level === "ERROR") result.status = "ERROR";
        else if (level === "WARN" && result.status !== "ERROR") result.status = "WARN";
        // INFO（確認情報）があっても ERROR/WARN がなければ総合判定は OK (🟢正常) のまま保持
    };

    try {
        let w = 0, h = 0;
        let metaDpi: number | null = null;
        let pixelData = null;
        let colorModeLabel = "";

        if (file.name.toLowerCase().endsWith(".psd")) {
            const buffer = await file.arrayBuffer();
            let psd: any = null;
            let directHeader = parsePsdHeaderDirectly(buffer);

            try {
                psd = readPsd(buffer);
            } catch (e: any) {
                // If ag-psd throws for CMYK or unsupported color mode, fallback to binary header parser
            }

            if (psd) {
                w = psd.width;
                h = psd.height;
                const mode = psd.colorMode;
                if (mode === 4) {
                    colorModeLabel = "CMYK";
                } else if (mode === 3) {
                    colorModeLabel = "RGB";
                } else if (mode === 1) {
                    colorModeLabel = "グレースケール";
                } else if (mode === 0) {
                    colorModeLabel = "モノクロ2階調";
                }

                // 未統合レイヤーチェック
                const layers = psd.children || [];
                if (layers.length > 1) {
                    addMessage("WARN", `PSD未統合注意: レイヤーが${layers.length}枚存在します`);
                } else if (layers.length === 1) {
                    const name = (layers[0].name || "").toLowerCase();
                    if (name !== "背景" && name !== "background") {
                        addMessage("WARN", `PSD未統合注意: レイヤー名が '${layers[0].name}' です（「背景」ではありません）`);
                    }
                }

                if (psd.canvas) {
                    pixelData = await checkImagePixels(psd.canvas);
                    result.previewUrl = createPreviewDataUrl(psd.canvas);
                } else {
                    const cmykCanvas = decodeCmykPsdToCanvas(buffer);
                    if (cmykCanvas) {
                        pixelData = await checkImagePixels(cmykCanvas);
                        result.previewUrl = createPreviewDataUrl(cmykCanvas);
                    }
                }
            } else if (directHeader) {
                w = directHeader.width;
                h = directHeader.height;
                const mode = directHeader.colorMode;
                if (mode === 4) {
                    colorModeLabel = "CMYK";
                } else if (mode === 3) {
                    colorModeLabel = "RGB";
                } else if (mode === 1) {
                    colorModeLabel = "グレースケール";
                } else if (mode === 0) {
                    colorModeLabel = "モノクロ2階調";
                }

                const cmykCanvas = decodeCmykPsdToCanvas(buffer);
                if (cmykCanvas) {
                    pixelData = await checkImagePixels(cmykCanvas);
                    result.previewUrl = createPreviewDataUrl(cmykCanvas);
                }
            } else {
                throw new Error("PSDヘッダーの解析に失敗しました");
            }

            // 1. Direct binary parsing for 8BIM 1005 (ResolutionInfo)
            metaDpi = readPsdResolutionDirectly(buffer);

            // 2. Fallback to ag-psd properties if binary extraction didn't find it
            if (metaDpi === null && psd?.resolutionInfo?.hRes) {
                metaDpi = Math.round(psd.resolutionInfo.hRes);
            }
        } else if (file.name.toLowerCase().endsWith(".tif") || file.name.toLowerCase().endsWith(".tiff")) {
            const buffer = await file.arrayBuffer();
            const canvas = await loadTiffCanvas(buffer);
            w = canvas.width;
            h = canvas.height;

            try {
                const ifds = UTIF.decode(buffer);
                if (ifds && ifds.length > 0) {
                    const ifd: any = ifds[0];

                    // カラーモード判定 (t262 = PhotometricInterpretation, UTIFは配列で格納)
                    const photometric = ifd.t262 && Array.isArray(ifd.t262) ? ifd.t262[0] : ifd.t262;
                    const samplesPerPixel = ifd.t277 && Array.isArray(ifd.t277) ? ifd.t277[0] : ifd.t277;

                    if (photometric === 5 || samplesPerPixel === 4) {
                        colorModeLabel = "CMYK";
                        addMessage("INFO", "CMYK注意: CMYK形式のため、ブラウザ表示で色味がズレる場合があります");
                    } else if (photometric === 1 || photometric === 0) {
                        colorModeLabel = "グレースケール";
                    } else {
                        colorModeLabel = "RGB";
                    }

                    // DPI取得 (t282 = XResolution)
                    if (ifd.t282) {
                        const resVal = Array.isArray(ifd.t282) ? ifd.t282[0] : ifd.t282;
                        if (typeof resVal === 'number' && resVal > 0) metaDpi = Math.round(resVal);
                    }
                }
            } catch (e) {
                // ignore
            }

            pixelData = await checkImagePixels(canvas);
            result.previewUrl = createPreviewDataUrl(canvas);
        } else {
            // PNG, JPG等
            if (file.name.toLowerCase().endsWith(".png")) {
                metaDpi = await extractPngDpi(file);
            }

            const img = await new Promise<HTMLImageElement>((resolve, reject) => {
                const i = new Image();
                i.onload = () => resolve(i);
                i.onerror = () => reject(new Error("画像ロードに失敗しました"));
                i.src = URL.createObjectURL(file);
            });
            w = img.width;
            h = img.height;
            
            pixelData = await checkImagePixels(img);
            result.previewUrl = createPreviewDataUrl(img);
            URL.revokeObjectURL(img.src);
        }

        result.size = [w, h];
        
        if (pixelData) {
            if (pixelData.hasTransparency) {
                addMessage("WARN", "透過検知: 画像内に背景が透明（Alpha < 255）な箇所が存在します (背景結合推奨)");
            }
            if (pixelData.isSingleColor) {
                addMessage("ERROR", "単一色検知: 画面全体が白紙または単一色で構成されています (レイヤー非表示保存ミスの恐れ)");
            }
        }

        if (!colorModeLabel && pixelData) {
            if (pixelData.hasColor) colorModeLabel = "RGB";
            else if (pixelData.pureBilevel) colorModeLabel = "モノクロ2階調";
            else colorModeLabel = "グレースケール";
        }

        const matched = matchPresetSize(w, h);
        let estDpi: number | null = null;

        // RGBファイルだが中身がグレー／2値かどうかを判定
        const isRgbLike = colorModeLabel === 'RGB' || colorModeLabel === 'CMYK';
        const contentIsGray   = isRgbLike && pixelData != null && !pixelData.hasColor && !pixelData.pureBilevel;
        const contentIsBinary = isRgbLike && pixelData != null && !pixelData.hasColor && pixelData.pureBilevel;

        // preset_info 用のラベル（規格判定欄に表示）
        let displayColorLabel = colorModeLabel;
        if (contentIsGray)   displayColorLabel = `${colorModeLabel}(中身グレー)`;
        if (contentIsBinary) displayColorLabel = `${colorModeLabel}(中身２値)`;

        if (!matched) {
            const guessed = guessNonstandardPreset(w, h);
            const guessMsg = guessed ? ` (※推測: おそらく${guessed}で作成された原稿です。印刷すると粗くなるため高解像度での再作成が必要です)` : "";
            addMessage("ERROR", `サイズ規格外: ${w}x${h} px は規定のB5/A4(350/600dpi)サイズ一覧に合致しません${guessMsg}`);
            result.preset_info = "規定外サイズ";
        } else {
            estDpi = matched.dpi;
            result.preset_info = displayColorLabel
                ? matched.name.replace(/^(\d+dpi)/, `$1 ${displayColorLabel}`)
                : matched.name;
        }

        // DPIと色彩に基づく警告
        if (pixelData && estDpi === 600) {
            if (pixelData.hasColor) {
                addMessage("WARN", "モード注意: 600dpiのカラー原稿です (データ容量肥大化の恐れ。カラーは350dpi推奨)");
            }
        } else if (pixelData && estDpi === 350) {
            if (!pixelData.hasColor) {
                if (pixelData.pureBilevel) {
                    addMessage("WARN", "モード注意: 350dpiで実質モノクロ2階調の原稿です (線のジャギやトーン潰れ・モアレの恐れ。モノクロ2階調本文は600dpi推奨)");
                } else {
                    addMessage("INFO", "DPI参考: 350dpiのグレースケール原稿です (水彩・厚塗り等は印刷可能ですが、主線のシャープさやセリフの鮮明さを重視する場合は600dpiでの作成をおすすめします)");
                }
            }
        }

        // メタデータ解像度の通知
        if (metaDpi !== null) {
            if (estDpi && Math.abs(metaDpi - estDpi) > 50) {
                if (metaDpi === 72 || metaDpi === 96) {
                    const reason = metaDpi === 72 ? "Web保存設定" : "OS既定値";
                    addMessage("INFO", `DPIヘッダー参考: ヘッダー解像度が ${metaDpi}dpi と記録されています (※ピクセル寸法は${estDpi}dpi規格に合致しているため印刷可能ですが、${reason}による自動付与の可能性があります)`);
                } else {
                    addMessage("INFO", `DPIメタデータ参考: ヘッダーDPI(${Math.round(metaDpi)}dpi) がピクセル数規格(${estDpi}dpi) と乖離しています`);
                }
            }
        } else {
            addMessage("INFO", "DPIメタデータ参考: ファイル内にDPI解像度メタ情報が含まれていません");
        }

        if (result.messages.length === 0) {
            addMessage("OK", "OK!: 原稿規格を満たしています！");
        }

        // colorMode フィールドをセット（プレビュー背景色の選択に使用）
        if (contentIsGray)                          result.colorMode = 'color-gray';
        else if (contentIsBinary)                   result.colorMode = 'color-binary';
        else if (colorModeLabel === 'CMYK')         result.colorMode = 'cmyk';
        else if (colorModeLabel === 'グレースケール') result.colorMode = 'grayscale';
        else if (colorModeLabel === 'モノクロ2階調') result.colorMode = 'binary';
        else                                        result.colorMode = 'color';

        return result;
    } catch (e: any) {
        result.status = "ERROR";
        result.error = e.message;
        addMessage("ERROR", `ファイル読み込み失敗: ${e.message}`);
        return result;
    }
}
