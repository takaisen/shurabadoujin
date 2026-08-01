import React, { useState, useCallback } from 'react';
import styles from './SimpleImageResizer.module.css';
import { resizeImageFile, type ResizedFileResult, type ResizerOptions } from '../utils/resizerEngine';
import JSZip from 'jszip';

export const SimpleImageResizer: React.FC = () => {
    const [isDragging, setIsDragging] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [convertedResults, setConvertedResults] = useState<ResizedFileResult[]>([]);
    const [progressInfo, setProgressInfo] = useState<{ current: number; total: number; filename: string } | null>(null);

    // Options state
    const [resizeMode, setResizeMode] = useState<'height' | 'width' | 'longest' | 'scale' | 'none'>('height');
    const [presetValue, setPresetValue] = useState<number>(1080);
    const [customValue, setCustomValue] = useState<number>(1080);
    const [outputFormat, setOutputFormat] = useState<'jpg' | 'png' | 'webp'>('jpg');
    const [jpegQuality, setJpegQuality] = useState<number>(0.90);

    const effectiveValue = presetValue === -1 ? customValue : presetValue;

    const onDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    }, []);

    const onDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    }, []);

    const unzipFiles = async (zipFile: File): Promise<File[]> => {
        const zip = new JSZip();
        const loadedZip = await zip.loadAsync(zipFile);
        const extractedFiles: File[] = [];

        for (const relativePath of Object.keys(loadedZip.files)) {
            const entry = loadedZip.files[relativePath];
            if (entry.dir || relativePath.startsWith('__MACOSX/') || relativePath.startsWith('.')) continue;

            const ext = relativePath.toLowerCase();
            if (ext.endsWith('.psd') || ext.endsWith('.png') || ext.endsWith('.jpg') || ext.endsWith('.jpeg') || ext.endsWith('.tif') || ext.endsWith('.tiff') || ext.endsWith('.webp')) {
                const blob = await entry.async('blob');
                const filename = relativePath.split('/').pop() || relativePath;
                extractedFiles.push(new File([blob], filename, { type: blob.type }));
            }
        }
        return extractedFiles;
    };

    const processFiles = async (files: FileList | File[]) => {
        setIsProcessing(true);
        const options: ResizerOptions = {
            mode: resizeMode,
            targetValue: effectiveValue,
            outputFormat,
            jpegQuality
        };

        const allFiles: File[] = [];
        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            if (file.name.toLowerCase().endsWith('.zip')) {
                const zipFiles = await unzipFiles(file);
                allFiles.push(...zipFiles);
            } else {
                allFiles.push(file);
            }
        }

        const validFiles = allFiles.filter(file => {
            const ext = file.name.toLowerCase();
            return ext.endsWith('.psd') || ext.endsWith('.png') || ext.endsWith('.jpg') || ext.endsWith('.jpeg') || ext.endsWith('.tif') || ext.endsWith('.tiff') || ext.endsWith('.webp');
        });

        const total = validFiles.length;
        setProgressInfo({ current: 0, total, filename: '' });

        for (let i = 0; i < total; i++) {
            const file = validFiles[i];
            setProgressInfo({ current: i + 1, total, filename: file.name });
            await new Promise(r => setTimeout(r, 15));

            try {
                const res = await resizeImageFile(file, options);
                setConvertedResults(prev => [...prev, res]);
            } catch (err) {
                console.error("リサイズエラー:", file.name, err);
            }
        }

        setIsProcessing(false);
        setProgressInfo(null);
    };

    const readEntriesPromise = (dirReader: any): Promise<any[]> => {
        return new Promise((resolve, reject) => {
            dirReader.readEntries((entries: any[]) => {
                resolve(entries);
            }, (err: any) => {
                reject(err);
            });
        });
    };

    const traverseFileTree = async (item: any, path = ''): Promise<File[]> => {
        if (item.isFile) {
            return new Promise((resolve) => {
                item.file((file: File) => {
                    resolve([file]);
                });
            });
        } else if (item.isDirectory) {
            const dirReader = item.createReader();
            let allEntries: any[] = [];
            let entries = await readEntriesPromise(dirReader);
            while (entries.length > 0) {
                allEntries = allEntries.concat(entries);
                entries = await readEntriesPromise(dirReader);
            }
            const files: File[] = [];
            for (const entry of allEntries) {
                const subFiles = await traverseFileTree(entry, path + item.name + '/');
                files.push(...subFiles);
            }
            return files;
        }
        return [];
    };

    const processItems = async (items: DataTransferItemList) => {
        setIsProcessing(true);
        const options: ResizerOptions = {
            mode: resizeMode,
            targetValue: effectiveValue,
            outputFormat,
            jpegQuality
        };

        const filePromises: Promise<File[]>[] = [];
        for (let i = 0; i < items.length; i++) {
            const item = typeof items[i].webkitGetAsEntry === 'function' ? items[i].webkitGetAsEntry() : null;
            if (item) {
                filePromises.push(traverseFileTree(item));
            } else {
                const file = items[i].getAsFile();
                if (file) filePromises.push(Promise.resolve([file]));
            }
        }

        const nestedFiles = await Promise.all(filePromises);
        const flatFiles = nestedFiles.flat().sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

        const validFiles = flatFiles.filter(file => {
            const ext = file.name.toLowerCase();
            return ext.endsWith('.psd') || ext.endsWith('.png') || ext.endsWith('.jpg') || ext.endsWith('.jpeg') || ext.endsWith('.tif') || ext.endsWith('.tiff') || ext.endsWith('.webp');
        });

        const total = validFiles.length;
        setProgressInfo({ current: 0, total, filename: '' });

        for (let i = 0; i < total; i++) {
            const file = validFiles[i];
            setProgressInfo({ current: i + 1, total, filename: file.name });
            await new Promise(r => setTimeout(r, 15));

            try {
                const res = await resizeImageFile(file, options);
                setConvertedResults(prev => [...prev, res]);
            } catch (err) {
                console.error("リサイズエラー:", file.name, err);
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
    }, [resizeMode, effectiveValue, outputFormat, jpegQuality]);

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
        link.setAttribute('download', `リサイズ画像_${timestamp}.zip`);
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
            {/* Options Bar */}
            <div className={styles.optionsBox}>
                <div className={styles.optionGroup}>
                    <label className={styles.optionLabel}>リサイズ方式</label>
                    <select 
                        className={styles.selectInput}
                        value={resizeMode}
                        onChange={e => {
                            const newMode = e.target.value as any;
                            setResizeMode(newMode);
                            if (newMode === 'height') setPresetValue(1080);
                            else if (newMode === 'width') setPresetValue(1920);
                            else if (newMode === 'longest') setPresetValue(1920);
                            else if (newMode === 'scale') setPresetValue(50);
                        }}
                    >
                        <option value="height">縦幅指定 (Height)</option>
                        <option value="width">横幅指定 (Width)</option>
                        <option value="longest">長辺指定 (Longest Side)</option>
                        <option value="scale">拡大縮小率 (%)</option>
                        <option value="none">リサイズなし (フォーマット変換のみ)</option>
                    </select>
                </div>

                {resizeMode !== 'none' && (
                    <div className={styles.optionGroup}>
                        <label className={styles.optionLabel}>
                            {resizeMode === 'height' && '縦幅 (px)'}
                            {resizeMode === 'width' && '横幅 (px)'}
                            {resizeMode === 'longest' && '長辺 (px)'}
                            {resizeMode === 'scale' && '倍率 (%)'}
                        </label>
                        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                            {resizeMode === 'height' && (
                                <select className={styles.selectInput} value={presetValue} onChange={e => setPresetValue(Number(e.target.value))}>
                                    <option value={2160}>2160px (4K)</option>
                                    <option value={1080}>1080px (FHD)</option>
                                    <option value={720}>720px (HD)</option>
                                    <option value={-1}>カスタム指定</option>
                                </select>
                            )}
                            {resizeMode === 'width' && (
                                <select className={styles.selectInput} value={presetValue} onChange={e => setPresetValue(Number(e.target.value))}>
                                    <option value={3840}>3840px (4K)</option>
                                    <option value={1920}>1920px (FHD)</option>
                                    <option value={1280}>1280px (HD)</option>
                                    <option value={-1}>カスタム指定</option>
                                </select>
                            )}
                            {resizeMode === 'longest' && (
                                <select className={styles.selectInput} value={presetValue} onChange={e => setPresetValue(Number(e.target.value))}>
                                    <option value={1920}>1920px</option>
                                    <option value={1200}>1200px</option>
                                    <option value={800}>800px</option>
                                    <option value={-1}>カスタム指定</option>
                                </select>
                            )}
                            {resizeMode === 'scale' && (
                                <select className={styles.selectInput} value={presetValue} onChange={e => setPresetValue(Number(e.target.value))}>
                                    <option value={75}>75% (3/4)</option>
                                    <option value={50}>50% (1/2)</option>
                                    <option value={25}>25% (1/4)</option>
                                    <option value={-1}>カスタム指定</option>
                                </select>
                            )}

                            {(presetValue === -1 || resizeMode === 'scale') && presetValue === -1 && (
                                <div style={{ display: 'flex', gap: '0.2rem', alignItems: 'center' }}>
                                    <input 
                                        type="number" 
                                        className={styles.numberInput} 
                                        value={customValue} 
                                        min={1} 
                                        max={10000} 
                                        onChange={e => setCustomValue(Number(e.target.value))}
                                    />
                                    <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                                        {resizeMode === 'scale' ? '%' : 'px'}
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                <div className={styles.optionGroup}>
                    <label className={styles.optionLabel}>保存形式</label>
                    <select 
                        className={styles.selectInput}
                        value={outputFormat}
                        onChange={e => setOutputFormat(e.target.value as any)}
                    >
                        <option value="jpg">JPG (標準・Web汎用)</option>
                        <option value="png">PNG (透過維持・最高解像度)</option>
                        <option value="webp">WebP (次世代軽量Web形式)</option>
                    </select>
                </div>

                {outputFormat === 'jpg' && (
                    <div className={styles.optionGroup}>
                        <label className={styles.optionLabel}>JPEG品質</label>
                        <select 
                            className={styles.selectInput}
                            value={jpegQuality}
                            onChange={e => setJpegQuality(Number(e.target.value))}
                        >
                            <option value={0.95}>95% (高画質)</option>
                            <option value={0.90}>90% (標準)</option>
                            <option value={0.80}>80% (軽量)</option>
                        </select>
                    </div>
                )}
            </div>

            {/* グラフィカル進捗バー */}
            {isProcessing && progressInfo && (
                <div className={styles.progressBox}>
                    <div className={styles.progressHeader}>
                        <span>🖼️ 画像一括リサイズ・形式変換中...</span>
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
                onClick={() => document.getElementById('resizer-file-upload')?.click()}
            >
                <div className={styles.dropIcon}>🖼️</div>
                <div className={styles.dropTitle}>画像ファイル・フォルダ・ZIPをここにドラッグ＆ドロップ</div>
                <div className={styles.dropSub}>またはクリックしてファイル選択（PSD, PNG, JPG, WebP, TIFF 対応）</div>
                <input 
                    type="file" 
                    id="resizer-file-upload" 
                    style={{ display: 'none' }} 
                    multiple 
                    accept=".psd,.png,.jpg,.jpeg,.tif,.tiff,.webp,.zip" 
                    onChange={onFileInput}
                />
            </div>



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

                    <div className={styles.tableWrapper}>
                        <table className={styles.resultsTable}>
                            <thead>
                                <tr>
                                    <th>元のファイル名</th>
                                    <th>リサイズ結果</th>
                                    <th>出力ファイル名</th>
                                    <th>サイズ (px)</th>
                                    <th>操作</th>
                                </tr>
                            </thead>
                            <tbody>
                                {convertedResults.map((res, idx) => (
                                    <tr key={idx}>
                                        <td style={{ fontFamily: 'monospace' }}>{res.originalFilename}</td>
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
                                        <td style={{ fontFamily: 'monospace', fontWeight: 600, color: 'var(--accent-color)' }}>
                                            {res.outputFilename}
                                        </td>
                                        <td>{res.outputSize[0]} &times; {res.outputSize[1]}</td>
                                        <td>
                                            <a 
                                                href={URL.createObjectURL(res.blob)} 
                                                download={res.outputFilename} 
                                                className={styles.downloadSingleBtn}
                                                style={{ textDecoration: 'none' }}
                                            >
                                                保存
                                            </a>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
};
