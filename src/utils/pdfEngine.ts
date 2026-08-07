import { PDFDocument, PDFName } from 'pdf-lib';
import { parsePsdHeaderDirectly, createPreviewDataUrl } from './checkerEngine';
import { decodeCmykPsdToCanvas } from './converterEngine';
import { readPsd } from 'ag-psd';
import UTIF from 'utif';

export type PdfPageItem = 
    | { type: 'image'; file: File; name: string; previewUrl?: string; width: number; height: number }
    | { type: 'blank'; name: string; width: number; height: number };

export type PdfMakerOptions = {
    insertBlankAfterCover: boolean;  // 2P目に白紙(表2遊び紙)挿入
    insertBlankBeforeBack: boolean; // n-1P目に白紙(表3遊び紙)挿入
    resizeWeb: boolean;             // Web軽量化(長辺2160px等にリサイズ)
    webMaxDimension: number;        // 軽量化時の長辺最大px (例: 2160)
    jpegQuality: number;            // リサイズ・Canvas変換時のJPEG品質 (0.85 〜 0.95)
    title?: string;                 // PDFプロパティ タイトル
    author?: string;                // PDFプロパティ 著者名
};

// 自然順ソート用ソーター
const naturalCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

export function sortFilesNaturally(files: File[]): File[] {
    return [...files].sort((a, b) => naturalCollator.compare(a.name, b.name));
}

// 画像ファイルをロードしてサイズとプレビューURLを取得する
export async function analyzeImageFile(file: File): Promise<{ width: number; height: number; previewUrl: string }> {
    const filename = file.name.toLowerCase();

    // 1. PSDファイルの場合
    if (filename.endsWith('.psd')) {
        const buffer = await file.arrayBuffer();
        let canvas: HTMLCanvasElement | null = null;
        let w = 0, h = 0;

        try {
            const psd = readPsd(buffer, { skipThumbnail: true });
            w = psd.width;
            h = psd.height;
            if (psd.canvas) canvas = psd.canvas as HTMLCanvasElement;
        } catch {
            const header = parsePsdHeaderDirectly(buffer);
            if (header) {
                w = header.width;
                h = header.height;
            }
        }

        if (!canvas) {
            canvas = decodeCmykPsdToCanvas(buffer);
        }

        if (canvas) {
            return {
                width: canvas.width || w || 2000,
                height: canvas.height || h || 3000,
                previewUrl: createPreviewDataUrl(canvas)
            };
        }
        return { width: w || 2000, height: h || 3000, previewUrl: '' };
    }

    // 2. TIFFの場合
    if (filename.endsWith('.tif') || filename.endsWith('.tiff')) {
        const buffer = await file.arrayBuffer();
        const ifds = UTIF.decode(buffer);
        let w = 2000, h = 3000;
        if (ifds && ifds[0]) {
            w = ifds[0].width;
            h = ifds[0].height;
        }
        const img = new Image();
        const url = URL.createObjectURL(file);
        await new Promise((res) => { img.onload = res; img.onerror = res; img.src = url; });
        URL.revokeObjectURL(url);
        return { width: img.width || w, height: img.height || h, previewUrl: url };
    }

    // 3. 通常の画像 (JPG, PNG等)
    return new Promise((resolve) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
            resolve({ width: img.width, height: img.height, previewUrl: url });
        };
        img.onerror = () => {
            resolve({ width: 2000, height: 3000, previewUrl: url });
        };
        img.src = url;
    });
}

// ページ構成（白紙挿入含む）の計算
export function buildPdfPageList(items: PdfPageItem[], options: PdfMakerOptions): PdfPageItem[] {
    if (items.length === 0) return [];

    const result: PdfPageItem[] = [];
    const defaultW = items[0].width || 2000;
    const defaultH = items[0].height || 3000;

    for (let i = 0; i < items.length; i++) {
        const current = items[i];
        
        // 現在のページを追加
        result.push(current);

        // 表紙(0番目)を押し込んだ後、2P目白紙トグルがONの場合
        if (i === 0 && options.insertBlankAfterCover && items.length > 1) {
            result.push({
                type: 'blank',
                name: '白紙 (表紙裏・自動補完)',
                width: current.width || defaultW,
                height: current.height || defaultH
            });
        }

        // 裏表紙(最後)の1つ前で、n-1P目白紙トグルがONの場合
        if (i === items.length - 2 && options.insertBlankBeforeBack) {
            const nextItem = items[items.length - 1];
            result.push({
                type: 'blank',
                name: '白紙 (裏表紙前・自動補完)',
                width: nextItem.width || defaultW,
                height: nextItem.height || defaultH
            });
        }
    }

    return result;
}

// 画像ファイルを JPEG バイトアレイへ変換（リサイズやPSD/PNG対応）
async function imageFileToJpegBytes(file: File, options: PdfMakerOptions): Promise<{ data: Uint8Array; width: number; height: number }> {
    const filename = file.name.toLowerCase();
    const isJpg = filename.endsWith('.jpg') || filename.endsWith('.jpeg');

    // 画像の元サイズを取得
    const { previewUrl, width: origW, height: origH } = await analyzeImageFile(file);

    // リサイズが必要かどうか判定 (画像が指定長辺を超えている場合のみリサイズ)
    let needsResize = false;
    if (options.resizeWeb && options.webMaxDimension > 0) {
        if (origW > options.webMaxDimension || origH > options.webMaxDimension) {
            needsResize = true;
        }
    }

    // 純粋なJPGで、リサイズ不要の場合はそのままバイナリを返す（無劣化・超高速・再圧縮なし）
    if (isJpg && !needsResize) {
        const arrayBuf = await file.arrayBuffer();
        return { data: new Uint8Array(arrayBuf), width: origW, height: origH };
    }

    // Canvasを通してJPEG化 / リサイズ
    const img = new Image();
    await new Promise(res => { img.onload = res; img.onerror = res; img.src = previewUrl || URL.createObjectURL(file); });

    let targetW = img.width || origW;
    let targetH = img.height || origH;

    if (options.resizeWeb && options.webMaxDimension > 0) {
        const maxDim = options.webMaxDimension;
        if (targetW > maxDim || targetH > maxDim) {
            if (targetW >= targetH) {
                targetH = Math.round((targetH * maxDim) / targetW);
                targetW = maxDim;
            } else {
                targetW = Math.round((targetW * maxDim) / targetH);
                targetH = maxDim;
            }
        }
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error("Canvas context creation failed");

    // 背景を白で塗る（PNG透過対策）
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/jpeg', options.jpegQuality || 0.92));
    if (!blob) throw new Error("Failed to export canvas to JPEG Blob");

    const arrayBuf = await blob.arrayBuffer();
    return { data: new Uint8Array(arrayBuf), width: targetW, height: targetH };
}

// メインPDF生成処理
export async function createDoujinPdf(
    pageItems: PdfPageItem[],
    options: PdfMakerOptions,
    onProgress?: (current: number, total: number, statusText: string) => void
): Promise<Uint8Array> {
    const pdfDoc = await PDFDocument.create();

    // メタデータ（タイトル・著者名）
    if (options.title) pdfDoc.setTitle(options.title);
    if (options.author) pdfDoc.setAuthor(options.author);
    pdfDoc.setCreator("同人原稿一発ツール (DoujinWebTools)");

    const total = pageItems.length;

    for (let i = 0; i < total; i++) {
        const pageItem = pageItems[i];
        if (onProgress) {
            onProgress(i + 1, total, pageItem.type === 'blank' ? '白紙ページを追加中...' : `画像処理中: ${pageItem.name}`);
        }

        if (pageItem.type === 'blank') {
            // 白紙ページの追加 (ポイント単位: 1px = 0.75pt 相当、PDF寸法に合致させる)
            const ptW = pageItem.width * 0.75;
            const ptH = pageItem.height * 0.75;
            pdfDoc.addPage([ptW, ptH]);
        } else {
            const { data, width, height } = await imageFileToJpegBytes(pageItem.file, options);
            const embeddedImg = await pdfDoc.embedJpg(data);

            const ptW = width * 0.75;
            const ptH = height * 0.75;
            const page = pdfDoc.addPage([ptW, ptH]);
            page.drawImage(embeddedImg, {
                x: 0,
                y: 0,
                width: ptW,
                height: ptH
            });
        }
    }

    // --------------------------------------------------------------------------
    // 右開き (R2L) ＆ 表紙付き見開き (TwoPageRight) 初期表示フラグの埋め込み
    // --------------------------------------------------------------------------
    const catalog = pdfDoc.catalog;
    
    // PageLayout: TwoPageRight (表紙1枚、2P目から右・左見開き)
    catalog.set(PDFName.of('PageLayout'), PDFName.of('TwoPageRight'));

    // ViewerPreferences: { Direction: R2L, DisplayDocTitle: true }
    const viewerPrefs = pdfDoc.context.obj({
        Direction: PDFName.of('R2L'),
        DisplayDocTitle: true
    });
    catalog.set(PDFName.of('ViewerPreferences'), viewerPrefs);

    const pdfBytes = await pdfDoc.save();
    return pdfBytes;
}
