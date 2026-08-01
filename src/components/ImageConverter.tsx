import React, { useState, useCallback } from 'react';
import styles from './ImageConverter.module.css';
import { convertFileToJpg, type ConvertedFileResult, type ConverterOptions } from '../utils/converterEngine';
import JSZip from 'jszip';

export const ImageConverter: React.FC = () => {
    const [isDragging, setIsDragging] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [convertedResults, setConvertedResults] = useState<ConvertedFileResult[]>([]);
    const [isAccordionOpen, setIsAccordionOpen] = useState(false);
    const [progressInfo, setProgressInfo] = useState<{ current: number; total: number; filename: string } | null>(null);

    // Options state
    const [presetHeight, setPresetHeight] = useState<number>(2160); // 2160px default
    const [customHeight, setCustomHeight] = useState<number>(2000);
    const [spreadMode, setSpreadMode] = useState<'recombine' | 'split' | 'crop_only' | 'both'>('recombine');
    
    const [presetQuality, setPresetQuality] = useState<number>(0.93);
    const [customQuality, setCustomQuality] = useState<number>(90);
    const [enableAntiMoire, setEnableAntiMoire] = useState<boolean>(true);

    const effectiveTargetHeight = presetHeight === -1 ? customHeight : presetHeight;
    const effectiveJpegQuality = presetQuality === -1 ? customQuality / 100.0 : presetQuality;

    const onDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    }, []);

    const onDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    }, []);

    const extractZipFiles = async (zipFile: File): Promise<File[]> => {
        const files: File[] = [];
        try {
            const zip = await JSZip.loadAsync(zipFile);
            for (const relativePath of Object.keys(zip.files)) {
                const entry = zip.files[relativePath];
                if (entry.dir || relativePath.includes('__MACOSX/') || relativePath.startsWith('.')) continue;

                const filename = relativePath.split('/').pop() || entry.name;
                const lower = filename.toLowerCase();

                if (lower.endsWith('.psd') || lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.tif') || lower.endsWith('.tiff')) {
                    const blob = await entry.async('blob');
                    const file = new File([blob], filename);
                    files.push(file);
                }
            }
        } catch (err) {
            console.error("ZIPの解凍に失敗しました:", err);
        }
        return files;
    };

    const traverseDirectory = async (entry: any): Promise<File[]> => {
        const files: File[] = [];
        if (entry.isFile) {
            await new Promise<void>((resolve) => {
                entry.file(async (file: File) => {
                    if (file.name.toLowerCase().endsWith('.zip')) {
                        const unzipped = await extractZipFiles(file);
                        files.push(...unzipped);
                    } else {
                        files.push(file);
                    }
                    resolve();
                });
            });
        } else if (entry.isDirectory) {
            const dirReader = entry.createReader();
            const readEntries = async (): Promise<any[]> => {
                const entries: any[] = [];
                let batch: any[] = await new Promise((resolve) => dirReader.readEntries(resolve));
                while (batch.length > 0) {
                    entries.push(...batch);
                    batch = await new Promise((resolve) => dirReader.readEntries(resolve));
                }
                return entries;
            };
            const entries = await readEntries();
            for (const childEntry of entries) {
                const childFiles = await traverseDirectory(childEntry);
                files.push(...childFiles);
            }
        }
        return files;
    };

    const processFiles = async (files: FileList | File[]) => {
        setIsProcessing(true);
        const options: ConverterOptions = {
            targetHeight: effectiveTargetHeight,
            jpegQuality: effectiveJpegQuality,
            spreadMode,
            enableAntiMoire
        };

        const allFiles: File[] = [];
        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            if (file.name.toLowerCase().endsWith('.zip')) {
                const unzipped = await extractZipFiles(file);
                allFiles.push(...unzipped);
            } else {
                allFiles.push(file);
            }
        }

        const sortedFiles = allFiles.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

        for (const file of sortedFiles) {
            const ext = file.name.toLowerCase();
            if (ext.endsWith('.psd') || ext.endsWith('.png') || ext.endsWith('.jpg') || ext.endsWith('.jpeg') || ext.endsWith('.tif') || ext.endsWith('.tiff')) {
                try {
                    const resList = await convertFileToJpg(file, options);
                    setConvertedResults(prev => [...prev, ...resList]);
                } catch (err) {
                    console.error("変換エラー:", file.name, err);
                }
            }
        }
        setIsProcessing(false);
    };

    const processItems = async (items: DataTransferItemList) => {
        setIsProcessing(true);
        const filePromises: Promise<File[]>[] = [];

        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            const entry = item.webkitGetAsEntry ? item.webkitGetAsEntry() : null;
            if (entry) {
                filePromises.push(traverseDirectory(entry));
            } else {
                const file = item.getAsFile();
                if (file) {
                    if (file.name.toLowerCase().endsWith('.zip')) {
                        filePromises.push(extractZipFiles(file));
                    } else {
                        filePromises.push(Promise.resolve([file]));
                    }
                }
            }
        }

        const nestedFiles = await Promise.all(filePromises);
        const flatFiles = nestedFiles.flat().sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

        const options: ConverterOptions = {
            targetHeight: effectiveTargetHeight,
            jpegQuality: effectiveJpegQuality,
            spreadMode,
            enableAntiMoire
        };

        const validFiles = flatFiles.filter(file => {
            const ext = file.name.toLowerCase();
            return ext.endsWith('.psd') || ext.endsWith('.png') || ext.endsWith('.jpg') || ext.endsWith('.jpeg') || ext.endsWith('.tif') || ext.endsWith('.tiff');
        });

        const total = validFiles.length;
        setProgressInfo({ current: 0, total, filename: '' });

        for (let i = 0; i < total; i++) {
            const file = validFiles[i];
            setProgressInfo({ current: i + 1, total, filename: file.name });
            // UI再描画のための小休憩
            await new Promise(r => setTimeout(r, 20));

            try {
                const resList = await convertFileToJpg(file, options);
                setConvertedResults(prev => [...prev, ...resList]);
            } catch (err) {
                console.error("変換エラー:", file.name, err);
            }
        }

        setIsProcessing(false);
        setProgressInfo(null);
    };

    const onDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
            processItems(e.dataTransfer.items);
        } else if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            processFiles(e.dataTransfer.files);
        }
    }, [effectiveTargetHeight, spreadMode, effectiveJpegQuality, enableAntiMoire]);

    const onFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            processFiles(e.target.files);
        }
    };

    const downloadAllAsZip = async () => {
        if (convertedResults.length === 0) return;
        const zip = new JSZip();

        convertedResults.forEach((res) => {
            zip.file(res.outputFilename, res.blob);
        });

        const zipBlob = await zip.generateAsync({ type: 'blob' });
        const url = URL.createObjectURL(zipBlob);
        const link = document.createElement('a');
        link.href = url;

        const now = new Date();
        const timestamp = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
        link.setAttribute('download', `原稿JPG変換_${timestamp}.zip`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const saveDirectToFolder = async () => {
        if (convertedResults.length === 0) return;
        if (!('showDirectoryPicker' in window)) return;
        try {
            const dirHandle = await (window as any).showDirectoryPicker();
            setIsProcessing(true);
            for (let i = 0; i < convertedResults.length; i++) {
                const res = convertedResults[i];
                setProgressInfo({ current: i + 1, total: convertedResults.length, filename: `保存中: ${res.outputFilename}` });
                const fileHandle = await dirHandle.getFileHandle(res.outputFilename, { create: true });
                const writable = await fileHandle.createWritable();
                await writable.write(res.blob);
                await writable.close();
            }
            setIsProcessing(false);
            setProgressInfo(null);
            alert("✅ 選択したフォルダへすべてのファイルを直接保存しました！");
        } catch (err: any) {
            setIsProcessing(false);
            setProgressInfo(null);
            if (err.name !== 'AbortError') {
                alert("フォルダ保存中にエラーが発生しました。ZIP保存をお試しください。");
            }
        }
    };

    const supportsDirectoryPicker = 'showDirectoryPicker' in window;

    return (
        <div className={styles.container}>
            {/* 詳細な仕様・サイズの解説アコーディオン */}
            <div className={styles.summaryBox}>
                <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                    ✂️ 印刷用B5原稿の不要領域（塗り足し・ノド・トンボ余白）の一括自動トリミング仕様
                </div>
                <details 
                    className={styles.accordionDetails} 
                    onToggle={(e) => setIsAccordionOpen((e.target as HTMLDetailsElement).open)}
                >
                    <summary className={styles.accordionSummary}>
                        {isAccordionOpen ? '▲ 原稿サイズと自動トリミングの詳細な仕組みを隠す（クリックで折りたたむ）' : '▼ 原稿サイズと自動トリミングの詳細な仕組みを見る（クリックで展開）'}
                    </summary>
                    <div className={styles.accordionContent}>
                        <div>
                            <b>1. B5原稿の不要領域（塗り足し3mm/5mm・A4余白枠）の自動カット</b><br />
                            B5原稿の外周にある断裁用塗り足し領域（3mm/5mm）や、A4用紙枠（トンボや大きな外枠余白）を自動識別。余分な外枠をしっかり大きく切り落とし、B5実寸法（182×257mm）の仕上がり領域のみを正確に中央切り抜きします。
                        </div>
                        <div>
                            <b>2. 見開き原稿のノド（中央部）塗り足しパターンの完全自動検出＆除去</b><br />
                            見開き画像についてもすべてのパターンに対応しています：<br />
                            • <b>ノド塗り足しなし（外周のみ）</b>: 中央はカットせず外周塗り足しのみをトリミング。<br />
                            • <b>ノド片側1つのみ塗り足し</b>: 片側に挟まったノド塗り足しを自動検出して正確に切り落とし。<br />
                            • <b>ノド両側2つ塗り足し（単ページ2枚連結 / A4見開き）</b>: 左右ページに分割後、各自の仕上がり領域をトリミングして隙間なく再結合。
                        </div>
                        <div>
                            <b>3. 左右2ページ分割機能</b><br />
                            DLsiteやBOOTH等で「左右の単ページに分けて縦スクロール/1Pめくりで電子頒布したい」場合、オプションで『左右2ページに分割して保存』を選択すると、見開き画像から左ページ（`_L.jpg`）・右ページ（`_R.jpg`）を別々の仕上がり単ページデータとして保存できます。
                        </div>
                        <div>
                            <b>4. デジタル表示向け高品質リサイズ（Lanczos補間）</b><br />
                            印刷用600dpi（長辺6000px超）の巨大データをそのままWeb配信するとファイル容量が大きく重くなります。高性能なLanczos補間アルゴリズムにより、モニターやiPad等のタブレットで最も美しく見える縦2160px（4K/電子書籍標準）等へ綺麗に縮小して出力します。
                        </div>
                        <div>
                            <b>5. 特殊な原稿データに関するご注意</b><br />
                            一般的なB5・A4原稿であれば高確率で自動変換できますが、特殊な変形キャンバスサイズやイレギュラーな配置など、どうしても自動認識でうまく変換できないパターンがごく稀に（1%程度）存在する場合があります。そのような特殊なページにつきましては、CLIP STUDIO等の画像編集ソフトにて手動で調整・切り抜き変換されることをおすすめいたします。
                        </div>
                    </div>
                </details>
            </div>

            {/* Options Bar */}
            <div className={styles.optionsBox}>
                <div className={styles.optionGroup}>
                    <label className={styles.optionLabel}>出力サイズ (縦幅指定)</label>
                    <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                        <select 
                            className={styles.selectInput} 
                            value={presetHeight} 
                            onChange={e => setPresetHeight(Number(e.target.value))}
                        >
                            <option value={2160}>2160px (4K / デジタル電子書籍標準)</option>
                            <option value={1920}>1920px (フルHD画面向け)</option>
                            <option value={1440}>1440px (WEB/SNS用軽量版)</option>
                            <option value={1200}>1200px (スマホ・SNS超軽量版)</option>
                            <option value={0}>原寸 (B5仕上がりサイズそのまま)</option>
                            <option value={-1}>カスタム (数値直接指定)</option>
                        </select>

                        {presetHeight === -1 && (
                            <div style={{ display: 'flex', gap: '0.2rem', alignItems: 'center' }}>
                                <input 
                                    type="number" 
                                    className={styles.numberInput} 
                                    value={customHeight} 
                                    min={100} 
                                    max={10000} 
                                    onChange={e => setCustomHeight(Number(e.target.value))}
                                />
                                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>px</span>
                            </div>
                        )}
                    </div>
                </div>

                <div className={styles.optionGroup}>
                    <label className={styles.optionLabel}>見開きページの処理 (※見開き原稿が含まれる場合のみ自動適用)</label>
                    <select 
                        className={styles.selectInput} 
                        value={spreadMode} 
                        onChange={e => setSpreadMode(e.target.value as any)}
                    >
                        <option value="recombine">ノド塗り足しを除去して連結 (おすすめ)</option>
                        <option value="split">左右2ページに分割して保存 (_L, _R)</option>
                        <option value="crop_only">中央仕上がり枠で外周のみクロップ (最初からノド塗り足しがない見開き用)</option>
                        <option value="both">【両方保存】見開き結合版と左右2ページ分割版の両方を別名出力</option>
                    </select>
                </div>

                <div className={styles.optionGroup}>
                    <label className={styles.optionLabel}>JPEG画質</label>
                    <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                        <select 
                            className={styles.selectInput} 
                            value={presetQuality} 
                            onChange={e => setPresetQuality(Number(e.target.value))}
                        >
                            <option value={1.0}>100% (最高画質 / 非圧縮級)</option>
                            <option value={0.95}>95% (高画質 / 電子書籍・画集用)</option>
                            <option value={0.93}>93% (標準高画質)</option>
                            <option value={0.90}>90% (標準 / 容量バランス重視)</option>
                            <option value={0.85}>85% (軽量 / Web・SNSサンプル用)</option>
                            <option value={0.80}>80% (超軽量 / おためし配布用)</option>
                            <option value={-1}>カスタム (数値直接指定)</option>
                        </select>

                        {presetQuality === -1 && (
                            <div style={{ display: 'flex', gap: '0.2rem', alignItems: 'center' }}>
                                <input 
                                    type="number" 
                                    className={styles.numberInput} 
                                    value={customQuality} 
                                    min={10} 
                                    max={100} 
                                    onChange={e => setCustomQuality(Number(e.target.value))}
                                />
                                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>%</span>
                            </div>
                        )}
                    </div>
                </div>

                <div className={styles.optionGroup}>
                    <label className={styles.optionLabel}>モアレ軽減処理</label>
                    <label style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', cursor: 'pointer', fontSize: '0.85rem', color: 'var(--text-primary)', marginTop: '0.2rem' }}>
                        <input 
                            type="checkbox" 
                            checked={enableAntiMoire} 
                            onChange={e => setEnableAntiMoire(e.target.checked)}
                        />
                        <span>トーンの干渉縞（モアレ）を自動抑制する (微小ぼかし適用)</span>
                    </label>
                </div>
            </div>

            {/* グラフィカル進捗バー */}
            {isProcessing && progressInfo && (
                <div className={styles.progressBox}>
                    <div className={styles.progressHeader}>
                        <span>⚙️ WEB/電子書籍用データに一括変換中...</span>
                        <span>{progressInfo.current} / {progressInfo.total} ファイル ({Math.round((progressInfo.current / (progressInfo.total || 1)) * 100)}%)</span>
                    </div>
                    <div className={styles.progressBarTrack}>
                        <div 
                            className={styles.progressBarFill} 
                            style={{ width: `${Math.round((progressInfo.current / (progressInfo.total || 1)) * 100)}%` }} 
                        />
                    </div>
                    {progressInfo.filename && (
                        <div className={styles.progressDetail}>
                            📄 処理中のファイル: {progressInfo.filename}
                        </div>
                    )}
                </div>
            )}

            {/* Dropzone */}
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '0.35rem', textAlign: 'left' }}>
                ※ .clip形式は非対応です
            </div>
            <div 
                className={`${styles.dropzone} ${isDragging ? styles.active : ''}`}
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
                onClick={() => document.getElementById('converter-file-upload')?.click()}
            >
                <div className={styles.dropzoneIcon}>🖼️</div>
                <div className={styles.dropzoneText}>
                    B5原稿データ・フォルダ・ZIPをここにドロップ
                </div>
                <div className={styles.dropzoneSubText}>
                    (塗り足し自動カット・ノド分割/再結合・電子書籍用高画質JPGに一括変換) またはクリックして選択
                </div>
                <input 
                    id="converter-file-upload" 
                    type="file" 
                    multiple 
                    accept=".psd,.png,.jpg,.jpeg,.tif,.tiff,.zip" 
                    style={{ display: 'none' }} 
                    onChange={onFileInput}
                />
            </div>



            {isProcessing && <div style={{ textAlign: 'center', padding: '0.5rem' }}>高画質トリミング・変換中...</div>}

            {/* Results Table */}
            {convertedResults.length > 0 && (
                <div className={styles.resultsBox}>
                    <div className={styles.resultsHeader}>
                        <h3 style={{ margin: 0 }}>変換結果一覧 ({convertedResults.length}件)</h3>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            {supportsDirectoryPicker && (
                                <button 
                                    className={styles.downloadZipBtn} 
                                    style={{ background: '#059669' }} 
                                    onClick={saveDirectToFolder}
                                >
                                    📁 フォルダへ直接一括保存 (ZIP解凍不要)
                                </button>
                            )}
                            <button className={styles.downloadZipBtn} onClick={downloadAllAsZip}>
                                📦 全ファイルをZIPでダウンロード
                            </button>
                        </div>
                    </div>

                    <div className={styles.resultsTableWrapper}>
                        <table className={styles.resultsTable}>
                            <thead>
                                <tr>
                                    <th style={{ width: '200px' }}>元ファイル名</th>
                                    <th style={{ width: '200px' }}>変換後ファイル名</th>
                                    <th style={{ width: '220px' }}>自動識別プリセット</th>
                                    <th style={{ width: '130px' }}>出力ピクセル</th>
                                    <th>ダウンロード</th>
                                </tr>
                            </thead>
                            <tbody>
                                {convertedResults.map((res, idx) => {
                                    const objectUrl = URL.createObjectURL(res.blob);
                                    return (
                                        <tr key={`${res.outputFilename}-${idx}`}>
                                            <td>{res.originalFilename}</td>
                                            <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{res.outputFilename}</td>
                                            <td>
                                                {res.presetInfo}
                                                {res.wasCmyk && (
                                                    <span style={{
                                                        display: 'inline-block',
                                                        marginLeft: '0.4rem',
                                                        padding: '1px 6px',
                                                        borderRadius: '4px',
                                                        background: '#7c3aed',
                                                        color: '#fff',
                                                        fontSize: '0.72rem',
                                                        fontWeight: 700,
                                                        verticalAlign: 'middle',
                                                    }}>
                                                        CMYK変換
                                                    </span>
                                                )}
                                            </td>
                                            <td style={{ fontFamily: 'monospace' }}>{res.outputSize[0]} × {res.outputSize[1]}</td>
                                            <td>
                                                <a 
                                                    href={objectUrl} 
                                                    download={res.outputFilename} 
                                                    className={styles.singleDownloadBtn}
                                                >
                                                    💾 保存
                                                </a>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
};
