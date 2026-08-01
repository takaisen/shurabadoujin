import React, { useState, useCallback } from 'react';
import styles from './LintChecker.module.css';
import { validateFile, type ValidationResult } from '../utils/checkerEngine';
import JSZip from 'jszip';
import { GuideModal } from './GuideModal';

export const LintChecker: React.FC = () => {
    const [isDragging, setIsDragging] = useState(false);
    const [results, setResults] = useState<ValidationResult[]>([]);
    const [isProcessing, setIsProcessing] = useState(false);
    const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
    const [allCopied, setAllCopied] = useState(false);
    const [isGuideModalOpen, setIsGuideModalOpen] = useState(false);
    const [isAccordionOpen, setIsAccordionOpen] = useState(false);
    const [previewTarget, setPreviewTarget] = useState<ValidationResult | null>(null);

    const copyTextToClipboard = async (text: string) => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
        } else {
            const textarea = document.createElement('textarea');
            textarea.value = text;
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
        }
    };

    const copyRow = async (res: ValidationResult, idx: number) => {
        const msgText = res.messages.map(m => m.text).join(' / ');
        const fullText = `[${res.status}] ${res.filename} (${res.size[0]}x${res.size[1]}px - ${res.preset_info}): ${msgText}`;
        await copyTextToClipboard(fullText);
        setCopiedIndex(idx);
        setTimeout(() => setCopiedIndex(null), 1500);
    };

    const copyAllResults = async () => {
        const text = results.map(res => {
            const msgText = res.messages.map(m => m.text).join(' / ');
            return `[${res.status}] ${res.filename} (${res.size[0]}x${res.size[1]}px - ${res.preset_info}): ${msgText}`;
        }).join('\n');
        await copyTextToClipboard(text);
        setAllCopied(true);
        setTimeout(() => setAllCopied(false), 1500);
    };

    const downloadCSV = () => {
        if (results.length === 0) return;
        
        let csvContent = '\uFEFF"判定","ファイル名","幅(px)","高さ(px)","規格判定","解析詳細・アドバイス"\n';
        
        results.forEach(res => {
            const status = `"${res.status.replace(/"/g, '""')}"`;
            const filename = `"${res.filename.replace(/"/g, '""')}"`;
            const width = res.size[0];
            const height = res.size[1];
            const preset = `"${res.preset_info.replace(/"/g, '""')}"`;
            const messages = `"${res.messages.map(m => m.text).join(' / ').replace(/"/g, '""')}"`;
            
            csvContent += `${status},${filename},${width},${height},${preset},${messages}\n`;
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        const now = new Date();
        const timestamp = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
        link.setAttribute('download', `原稿チェック結果_${timestamp}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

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
            console.error("ZIPの展開に失敗しました:", err);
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
                const res = await validateFile(file);
                setResults(prev => [res, ...prev]);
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

        for (const file of flatFiles) {
            const ext = file.name.toLowerCase();
            if (ext.endsWith('.psd') || ext.endsWith('.png') || ext.endsWith('.jpg') || ext.endsWith('.jpeg') || ext.endsWith('.tif') || ext.endsWith('.tiff')) {
                const res = await validateFile(file);
                setResults(prev => [res, ...prev]);
            }
        }
        setIsProcessing(false);
    };

    const onDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
            processItems(e.dataTransfer.items);
        } else if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            processFiles(e.dataTransfer.files);
        }
    }, []);

    const onFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            processFiles(e.target.files);
        }
    };

    const getIcon = (level: string) => {
        switch (level) {
            case 'OK': return '🟢';
            case 'INFO': return '🔵';
            case 'WARN': return '🟡';
            case 'ERROR': return '🔴';
            default: return '⚪';
        }
    };

    return (
        <div className={styles.container}>
            {/* 判定基準の3段階案内 (簡略 -> 折りたたみ詳細 -> 完全ガイドモーダル) */}
            <div className={styles.statusSummaryBox}>
                <div className={styles.statusBadgesRow}>
                    <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>【判定基準】</span>
                    <span className={styles.badgeItem}>🔴 <b>ERROR</b>: 印刷不可・修正必須</span>
                    <span className={styles.badgeItem}>🟡 <b>WARN</b>: 要確認・トラブル注意</span>
                    <span className={styles.badgeItem}>🔵 <b>INFO</b>: 参考・軽量化ヒント</span>
                    <span className={styles.badgeItem}>🟢 <b>OK</b>: 規定クリア</span>
                </div>

                <details 
                    className={styles.accordionDetails} 
                    onToggle={(e) => setIsAccordionOpen((e.target as HTMLDetailsElement).open)}
                >
                    <summary className={styles.accordionSummary}>
                        {isAccordionOpen ? '▲ 各判定の詳細な目安を隠す（クリックで折りたたむ）' : '▼ 各判定の詳細な目安を見る（クリックで展開）'}
                    </summary>
                    <div className={styles.accordionContent}>
                        <div>🔴 <b>ERROR</b>: サイズ規格外（B5/A4外）や、画面全白紙（レイヤー非表示保存ミス）など印刷時に大きな事故になる状態です。</div>
                        <div>🟡 <b>WARN</b>: 背景の透過（白塗り忘れ）、PSDレイヤー未統合、解像度と表現色のミスマッチ（600dpiカラー/350dpiモノクロ2階調：※グレースケールもペン線の鮮明さ重視なら600dpi推奨）など、仕上がりや容量に影響する項目です。</div>
                        <div>🔵 <b>INFO</b>: カラー保存だが中身はモノクロ（グレースケール保存で軽量化可能）、72/96dpiメタデータ等、印刷自体は可能だが参考になるアドバイスです。</div>
                        <div>🟢 <b>OK</b>: 規格・解像度・設定ともに完璧な状態です。</div>
                        
                        <button className={styles.openModalBtn} onClick={() => setIsGuideModalOpen(true)}>
                            📖 原稿判定ガイド (完全詳細版) を開く
                        </button>
                    </div>
                </details>
            </div>

            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: '0.35rem', textAlign: 'left' }}>
                ※ .clip形式は非対応です
            </div>

            <div 
                className={`${styles.dropzone} ${isDragging ? styles.active : ''}`}
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
                onClick={() => document.getElementById('file-upload')?.click()}
            >
                <div className={styles.dropzoneIcon}>📁</div>
                <div className={styles.dropzoneText}>
                    原稿データ・フォルダ・ZIPをここにドロップ
                </div>
                <div className={styles.dropzoneSubText}>
                    (ZIP解凍・フォルダ一括・PSD/PNG/TIFF/JPGに対応) またはクリックしてファイルを選択
                </div>
                <input 
                    id="file-upload" 
                    type="file" 
                    multiple 
                    accept=".psd,.png,.jpg,.jpeg,.tif,.tiff,.zip" 
                    style={{ display: 'none' }} 
                    onChange={onFileInput}
                />
            </div>

            {isProcessing && <div style={{ textAlign: 'center', padding: '0.5rem' }}>解析中...</div>}

            {results.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <div className={styles.tableHeaderActions}>
                        <span className={styles.tableTitle}>解析結果一覧 ({results.length}件)</span>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button className={styles.exportCsvBtn} onClick={downloadCSV}>
                                📊 CSVでダウンロード
                            </button>
                            <button className={styles.copyAllBtn} onClick={copyAllResults}>
                                📋 {allCopied ? '全件コピー完了！' : '全結果をテキストでコピー'}
                            </button>
                        </div>
                    </div>

                    <div className={styles.resultsTableWrapper}>
                        <table className={styles.resultsTable}>
                            <thead>
                                <tr>
                                    <th style={{ width: '85px' }}>判定</th>
                                    <th style={{ width: '200px' }}>ファイル名</th>
                                    <th style={{ width: '120px' }}>ピクセル寸法</th>
                                    <th style={{ width: '230px' }}>規格判定</th>
                                    <th>解析詳細・アドバイス</th>
                                </tr>
                            </thead>
                            <tbody>
                                {results.map((res, idx) => (
                                    <tr key={`${res.filename}-${idx}`}>
                                        <td>
                                            <span className={`${styles.statusBadge} ${styles[`status-${res.status}`]}`}>
                                                {res.status}
                                            </span>
                                        </td>
                                        <td className={styles.filenameCell}>
                                            <span 
                                                className={styles.filenameLink}
                                                onClick={() => setPreviewTarget(res)}
                                                title="クリックして原稿画像をプレビュー"
                                            >
                                                {res.filename} <span className={styles.previewIconTag}>🖼️</span>
                                            </span>
                                        </td>
                                        <td className={styles.sizeCell}>{res.size[0]} × {res.size[1]}</td>
                                        <td className={styles.presetCell}>{res.preset_info}</td>
                                        <td>
                                            <div className={styles.messagesCellContainer}>
                                                <div className={styles.messagesList}>
                                                    {res.messages.map((msg, mIdx) => (
                                                        <div key={mIdx} className={styles.messageItem}>
                                                            <span className={styles.messageIcon}>{getIcon(msg.level)}</span>
                                                            <span>{msg.text}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                                <button 
                                                    className={styles.rowCopyBtn}
                                                    title="この行の解析結果をコピー"
                                                    onClick={() => copyRow(res, idx)}
                                                >
                                                    📋 コピー
                                                </button>
                                                {copiedIndex === idx && (
                                                    <div className={styles.copiedTooltip}>
                                                        コピー完了！
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* 簡易閲覧 プレビューモーダル */}
            {previewTarget && (() => {
                const isCmykPreview = previewTarget.preset_info.includes('CMYK') || previewTarget.messages.some(m => m.text.includes('CMYK'));

                // カラーモード別のプレビュー背景色
                // カラー: Photoshop/Clip Studioと同様のダークグレー
                // グレスケール: 青みがかったグレー（白との区別が明確）
                // 2値(モノクロ): 少し暖色系の藍グレー
                // CMYK: カラーと同じダークグレー
                const canvasBg = (() => {
                    const mode = previewTarget.colorMode;
                    if (mode === 'grayscale' || mode === 'color-gray')   return '#3a3d50';   // 青みがかったグレー
                    if (mode === 'binary'    || mode === 'color-binary') return '#3d3a50';   // 藍紫みのグレー
                    return '#3a3a3a';                                                        // カラー/CMYK: ニュートラルダークグレー
                })();

                const canvasLabel = (() => {
                    const mode = previewTarget.colorMode;
                    if (mode === 'color-gray')   return 'カラーデータ・グレー原稿';
                    if (mode === 'color-binary') return 'カラーデータ・２値原稿';
                    if (mode === 'grayscale')    return 'グレースケール原稿';
                    if (mode === 'binary')       return 'モノクロ２値原稿';
                    if (mode === 'cmyk')         return 'CMYKカラー原稿';
                    return 'カラー(RGB)原稿';
                })();

                return (
                    <div className={styles.previewOverlay} onClick={() => setPreviewTarget(null)}>
                        <div className={styles.previewModal} onClick={e => e.stopPropagation()}>
                            <div className={styles.previewHeader}>
                                <div className={styles.previewTitle}>
                                    <span>🖼️ 原稿プレビュー</span>
                                    <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 400 }}>
                                        — {previewTarget.filename}
                                    </span>
                                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 400, background: 'var(--button-bg)', border: '1px solid var(--glass-border)', borderRadius: '4px', padding: '0.1rem 0.4rem' }}>
                                        {canvasLabel}
                                    </span>
                                </div>
                                <button className={styles.closeBtn} onClick={() => setPreviewTarget(null)}>✕</button>
                            </div>
                            <div className={styles.previewBody}>
                                {previewTarget.previewUrl ? (
                                    <div
                                        className={styles.previewCanvasArea}
                                        style={{ background: canvasBg }}
                                    >
                                        <img
                                            src={previewTarget.previewUrl}
                                            alt={previewTarget.filename}
                                            className={styles.previewImage}
                                        />
                                    </div>
                                ) : (
                                    <div style={{ padding: '2rem', color: 'var(--text-secondary)' }}>プレビュー画像を作成できませんでした</div>
                                )}
                                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '1rem 1.25rem' }}>
                                    {isCmykPreview && (
                                        <div className={styles.previewCmykNotice}>
                                            ⚠️ <b>CMYK表示について:</b> ブラウザ表示用に分光補正を適用してRGB表示しています。仕様上、お使いの環境や印刷結果と色味が若干異なって見える場合があります。
                                        </div>
                                    )}
                                    <div className={styles.previewMetaInfo}>
                                        <div><b>ファイル名:</b> {previewTarget.filename}</div>
                                        <div><b>画像サイズ:</b> {previewTarget.size[0]} × {previewTarget.size[1]} px</div>
                                        <div><b>規格判定:</b> {previewTarget.preset_info}</div>
                                        <div><b>総合ステータス:</b> <span className={`${styles.statusBadge} ${styles[`status-${previewTarget.status}`]}`}>{previewTarget.status}</span></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* 完全ガイドモーダル */}
            <GuideModal isOpen={isGuideModalOpen} onClose={() => setIsGuideModalOpen(false)} />
        </div>
    );
};
