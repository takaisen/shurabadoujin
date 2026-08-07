import React, { useState, useCallback } from 'react';
import styles from './PdfMaker.module.css';
import JSZip from 'jszip';
import {
    sortFilesNaturally,
    analyzeImageFile,
    buildPdfPageList,
    createDoujinPdf,
    type PdfPageItem,
    type PdfMakerOptions
} from '../utils/pdfEngine';

export const PdfMaker: React.FC = () => {
    const [isDragging, setIsDragging] = useState(false);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [rawPageItems, setRawPageItems] = useState<PdfPageItem[]>([]);
    const [progressStatus, setProgressStatus] = useState<string>('');

    // Options
    const [insertBlankAfterCover, setInsertBlankAfterCover] = useState<boolean>(true);
    const [insertBlankBeforeBack, setInsertBlankBeforeBack] = useState<boolean>(true);
    const [resizeWeb, setResizeWeb] = useState<boolean>(true);
    const [webMaxDimension, setWebMaxDimension] = useState<number>(2160);
    const [jpegQuality, setJpegQuality] = useState<number>(0.92);
    const [title, setTitle] = useState<string>('');
    const [author, setAuthor] = useState<string>('');

    const onDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    }, []);

    const onDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    }, []);

    // ディレクトリトラバース
    const traverseDirectory = async (entry: any): Promise<File[]> => {
        const files: File[] = [];
        if (entry.isFile) {
            const file = await new Promise<File>((resolve) => entry.file(resolve));
            const lower = file.name.toLowerCase();
            if (lower.endsWith('.psd') || lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.tif') || lower.endsWith('.tiff')) {
                files.push(file);
            }
        } else if (entry.isDirectory) {
            const dirReader = entry.createReader();
            const entries = await new Promise<any[]>((resolve) => dirReader.readEntries(resolve));
            for (const childEntry of entries) {
                const childFiles = await traverseDirectory(childEntry);
                files.push(...childFiles);
            }
        }
        return files;
    };

    // Zip解凍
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
            console.error("ZIP解凍エラー:", err);
        }
        return files;
    };

    // 入力ファイルの処理
    const handleFiles = async (rawFiles: File[], itemsList: any[] = [], explicitRootName?: string) => {
        setIsAnalyzing(true);
        setProgressStatus('画像ファイルを解析中...');

        let collectedFiles: File[] = [];

        if (itemsList.length > 0) {
            for (const item of itemsList) {
                const entry = item.webkitGetAsEntry ? item.webkitGetAsEntry() : null;
                if (entry) {
                    const extracted = await traverseDirectory(entry);
                    collectedFiles.push(...extracted);
                } else {
                    const file = item.getAsFile ? item.getAsFile() : null;
                    if (file) collectedFiles.push(file);
                }
            }
        } else {
            collectedFiles = [...rawFiles];
        }

        // ZIP展開
        const expandedFiles: File[] = [];
        for (const file of collectedFiles) {
            if (file.name.toLowerCase().endsWith('.zip')) {
                const extracted = await extractZipFiles(file);
                expandedFiles.push(...extracted);
            } else {
                expandedFiles.push(file);
            }
        }

        if (expandedFiles.length === 0) {
            setIsAnalyzing(false);
            setProgressStatus('');
            alert("有効な画像ファイル (JPG, PNG, PSD, TIFF, ZIP) が見つかりませんでした。");
            return;
        }

        // 自然順ソート
        const sortedFiles = sortFilesNaturally(expandedFiles);

        // 解析 & プレビューデータ作成
        const analyzedItems: PdfPageItem[] = [];
        for (let i = 0; i < sortedFiles.length; i++) {
            const file = sortedFiles[i];
            setProgressStatus(`解析中 (${i + 1}/${sortedFiles.length}): ${file.name}`);
            const { width, height, previewUrl } = await analyzeImageFile(file);
            analyzedItems.push({
                type: 'image',
                file,
                name: file.name,
                previewUrl,
                width,
                height
            });
        }

        setRawPageItems(analyzedItems);

        // 投入された画像データの長辺チェック (長辺が2160px以下なら自動的に「リサイズなし・元解像度のまま」をデフォルトに設定)
        const maxDimensionInBatch = Math.max(...analyzedItems.map(item => Math.max(item.width, item.height)));
        if (maxDimensionInBatch <= 2160 && maxDimensionInBatch > 0) {
            setResizeWeb(false);
        } else {
            setResizeWeb(true);
        }

        setIsAnalyzing(false);
        setProgressStatus('');

        // タイトル初期値（フォルダ名やZIP名を最優先取得）
        let detectedFolderOrZip = explicitRootName || '';

        // 1. webkitRelativePath から親フォルダ名を優先抽出 (例: "JPG JP/01.jpg" -> "JPG JP")
        if (!detectedFolderOrZip) {
            const fileWithRel = collectedFiles.find(f => (f as any).webkitRelativePath && String((f as any).webkitRelativePath).indexOf('/') !== -1);
            if (fileWithRel) {
                const relPath = String((fileWithRel as any).webkitRelativePath);
                const folderName = relPath.split('/')[0];
                if (folderName) detectedFolderOrZip = folderName;
            }
        }

        // 2. ドロップエントリからフォルダ名を抽出
        if (!detectedFolderOrZip && itemsList.length > 0) {
            for (const item of itemsList) {
                const entry = item.webkitGetAsEntry ? item.webkitGetAsEntry() : null;
                if (entry && entry.isDirectory) {
                    detectedFolderOrZip = entry.name;
                    break;
                }
            }
        }

        // 3. ZIPファイル名から抽出
        if (!detectedFolderOrZip && rawFiles.length === 1 && rawFiles[0].name.toLowerCase().endsWith('.zip')) {
            detectedFolderOrZip = rawFiles[0].name.replace(/\.zip$/i, '');
        }

        if (detectedFolderOrZip) {
            setTitle(detectedFolderOrZip);
        } else if (sortedFiles[0]) {
            const baseName = sortedFiles[0].name.replace(/\.[^/.]+$/, "").replace(/_\d+$/, "");
            setTitle(baseName);
        }
    };

    const onDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
        const items = Array.from(e.dataTransfer.items || []);
        const files = Array.from(e.dataTransfer.files || []);

        let rootName = '';
        if (items.length > 0 && typeof (items[0] as any).webkitGetAsEntry === 'function') {
            const entry = (items[0] as any).webkitGetAsEntry();
            if (entry && entry.name) {
                rootName = entry.name.replace(/\.zip$/i, '');
            }
        }

        handleFiles(files, items, rootName);
    }, []);

    const onFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            handleFiles(Array.from(e.target.files));
        }
    };

    // オプション適用済みの実ページリスト構築
    const pdfOptions: PdfMakerOptions = {
        insertBlankAfterCover,
        insertBlankBeforeBack,
        resizeWeb,
        webMaxDimension,
        jpegQuality,
        title,
        author
    };

    const displayPages = buildPdfPageList(rawPageItems, pdfOptions);

    // PDF作成実行
    const handleGeneratePdf = async () => {
        if (displayPages.length === 0) return;
        setIsGenerating(true);

        try {
            const pdfBytes = await createDoujinPdf(displayPages, pdfOptions, (cur, tot, text) => {
                setProgressStatus(`[${cur}/${tot}] ${text}`);
            });

            // Blobダウンロード
            const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${title || '同人誌_電子書籍'}.pdf`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        } catch (err: any) {
            console.error("PDF作成エラー:", err);
            alert(`PDFの作成に失敗しました: ${err?.message || err}`);
        } finally {
            setIsGenerating(false);
            setProgressStatus('');
        }
    };

    return (
        <div className={styles.container}>
            {/* ドロップゾーン */}
            <div 
                className={`${styles.dropZone} ${isDragging ? styles.dragging : ''}`}
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
                onClick={() => document.getElementById('pdf-file-input')?.click()}
            >
                <input 
                    type="file" 
                    id="pdf-file-input"
                    multiple
                    accept=".jpg,.jpeg,.png,.psd,.tif,.tiff,.zip"
                    style={{ display: 'none' }}
                    onChange={onFileInputChange}
                />
                <div className={styles.dropIcon}>📕</div>
                <div className={styles.dropTitle}>連番画像・ZIP・フォルダをドラッグ＆ドロップ</div>
                <div className={styles.dropSub}>JPG, PNG, PSD, TIFF, ZIPに対応 / 自動で自然順ソート ＆ 紙の本と同じ開き方（右開き見開き）でPDFを作成</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.5rem', textAlign: 'center', opacity: 0.85 }}>
                    💡 <b>提示・閲覧について:</b> 作成されたPDFは電子書籍規格（`R2L / TwoPageRight`）で保存されます。Acrobat ReaderやSideBooks等の電子書籍アプリで開くと完璧な「右開き見開き」で表示されます。（※Chrome/Firefox内蔵の簡易ビューアはブラウザ側の機能制限で左開き表示になる場合があります）
                </div>
            </div>

            {/* 解析中・PDF生成中ステータス */}
            {(isAnalyzing || isGenerating) && (
                <div style={{ textAlign: 'center', padding: '1rem', background: 'var(--card-bg)', borderRadius: '8px', border: '1px solid var(--glass-border)' }}>
                    <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--accent-color)', marginBottom: '0.4rem' }}>
                        ⏳ {progressStatus}
                    </div>
                </div>
            )}

            {/* サマリー & プレビュー */}
            {rawPageItems.length > 0 && (
                <>
                    {/* サマリー */}
                    <div className={styles.summaryCard}>
                        <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                            <div>
                                <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>解析サマリー: </span>
                                <span className={styles.summaryBadge}>
                                    全 {displayPages.length} ページ
                                </span>
                                {displayPages.length > 0 && displayPages.length % 4 === 0 ? (
                                    <span className={`${styles.pageCheckBadge} ${styles.badgeMultiple4}`}>
                                        🟢 4の倍数 (本・PDFに最適な構成)
                                    </span>
                                ) : displayPages.length % 2 === 0 ? (
                                    <span className={`${styles.pageCheckBadge} ${styles.badgeEven}`}>
                                        ℹ️ 偶数ページ構成
                                    </span>
                                ) : (
                                    <span className={`${styles.pageCheckBadge} ${styles.badgeOdd}`}>
                                        ℹ️ 奇数ページ構成
                                    </span>
                                )}
                                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginLeft: '0.75rem' }}>
                                    (元画像 {rawPageItems.length} 枚
                                    {insertBlankAfterCover ? ' + 表紙裏白紙1' : ''}
                                    {insertBlankBeforeBack ? ' + 裏表紙前白紙1' : ''})
                                </span>
                                {(() => {
                                    const imageItems = rawPageItems.filter(x => x.type === 'image');
                                    if (imageItems.length === 0) return null;

                                    const uniqueSizes: string[] = [];
                                    for (const img of imageItems) {
                                        const s = `${img.width}×${img.height}px`;
                                        if (!uniqueSizes.includes(s)) {
                                            uniqueSizes.push(s);
                                        }
                                    }

                                    let sizeDisplayText = '';
                                    if (uniqueSizes.length === 1) {
                                        sizeDisplayText = `全て同一 (${uniqueSizes[0]})`;
                                    } else if (uniqueSizes.length === 2) {
                                        sizeDisplayText = `混在 (${uniqueSizes.join('、')})`;
                                    } else {
                                        sizeDisplayText = `混在 (${uniqueSizes.slice(0, 2).join('、')} など)`;
                                    }

                                    return (
                                        <span style={{ fontSize: '0.85rem', color: 'var(--accent-color)', fontWeight: 700, marginLeft: '0.85rem' }}>
                                            📐 画像サイズ: {sizeDisplayText}
                                        </span>
                                    );
                                })()}
                            </div>
                            <button 
                                onClick={() => { setRawPageItems([]); setTitle(''); }}
                                style={{ background: 'transparent', border: '1px solid var(--glass-border)', color: 'var(--text-secondary)', padding: '0.35rem 0.75rem', borderRadius: '4px', cursor: 'pointer', fontSize: '0.82rem' }}
                            >
                                🗑️ クリアして別の原稿を選ぶ
                            </button>
                        </div>

                        {/* ファイル名連番の飛びチェック表示 */}
                        {(() => {
                            const gaps: string[] = [];
                            if (rawPageItems.length > 1) {
                                const parsed = rawPageItems
                                    .map(item => {
                                        const m = item.name.match(/\d+/g);
                                        return m && m.length > 0 ? { name: item.name, num: parseInt(m[m.length - 1], 10) } : null;
                                    })
                                    .filter((x): x is { name: string; num: number } => x !== null && !isNaN(x.num))
                                    .sort((a, b) => a.num - b.num);

                                for (let i = 0; i < parsed.length - 1; i++) {
                                    const curr = parsed[i];
                                    const next = parsed[i + 1];
                                    const diff = next.num - curr.num;

                                    // 1) 表紙直後 (01 -> 03) の欠番: 表紙裏白紙トグルがONなら正常スキップ
                                    if (curr.num === 1 && next.num === 3 && insertBlankAfterCover) continue;

                                    // 2) 裏表紙直前 (例: 26 -> 28) の欠番: 裏表紙手前白紙トグルがONかつnextが最後のファイルなら正常スキップ
                                    const isNextLastFile = (i === parsed.length - 2);
                                    if (isNextLastFile && insertBlankBeforeBack && diff === 2) continue;

                                    if (diff > 1) {
                                        const start = curr.num + 1;
                                        const end = next.num - 1;
                                        const rangeStr = start === end ? `${start}` : `${start}〜${end}`;
                                        gaps.push(`『${curr.name}』と『${next.name}』の間（${rangeStr}）のファイルが抜けている可能性があります`);
                                    }
                                }
                            }

                            if (gaps.length === 0) return null;
                            return (
                                <div className={styles.gapWarningBox}>
                                    <div style={{ fontWeight: 700, color: '#ff9800' }}>
                                        ⚠️ ファイル名連番の飛びを検知しました（※このままPDF作成も可能です）
                                    </div>
                                    {gaps.map((gapMsg, gIdx) => (
                                        <div key={gIdx} style={{ fontSize: '0.82rem' }}>
                                            ・ {gapMsg}
                                        </div>
                                    ))}
                                </div>
                            );
                        })()}
                    </div>

                    {/* ページプレビューグリッド (右開き本風見開き表示) */}
                    <div className={styles.previewSection}>
                        <div className={styles.sectionHeader}>
                            <span>📖 プレビュー (本と同じ右開き見開き表示)</span>
                            <span style={{ fontSize: '0.82rem', fontWeight: 400, color: 'var(--text-secondary)', marginLeft: 'auto' }}>
                                ※右側が前のページ、左側が次のページです
                            </span>
                        </div>
                        <div className={styles.spreadList}>
                            {(() => {
                                const rows: { rowIdx: number; right?: PdfPageItem & { pageNum: number }; left?: PdfPageItem & { pageNum: number } }[] = [];
                                if (displayPages.length > 0) {
                                    // P1 表紙
                                    rows.push({
                                        rowIdx: 0,
                                        right: { ...displayPages[0], pageNum: 1 },
                                        left: undefined
                                    });
                                    // P2以降
                                    let pIdx = 1;
                                    let rIdx = 1;
                                    while (pIdx < displayPages.length) {
                                        const right = displayPages[pIdx] ? { ...displayPages[pIdx], pageNum: pIdx + 1 } : undefined;
                                        const left = displayPages[pIdx + 1] ? { ...displayPages[pIdx + 1], pageNum: pIdx + 2 } : undefined;
                                        rows.push({ rowIdx: rIdx, right, left });
                                        pIdx += 2;
                                        rIdx++;
                                    }
                                }

                                return rows.map(row => (
                                    <div key={row.rowIdx} className={styles.spreadRow}>
                                        {/* 左ページ (後P) */}
                                        <div className={row.left ? styles.leftCell : `${styles.leftCell} ${styles.emptyCell}`}>
                                            {row.left ? (
                                                <div className={styles.pageCard}>
                                                    <span className={styles.pageNumberTag}>P{row.left.pageNum} (左)</span>
                                                    {row.left.type === 'blank' ? (
                                                        <div className={styles.blankThumb}>📄 白紙</div>
                                                    ) : row.left.previewUrl ? (
                                                        <img src={row.left.previewUrl} alt={row.left.name} className={styles.thumbImg} />
                                                    ) : (
                                                        <div className={styles.blankThumb}>🖼️ 画像</div>
                                                    )}
                                                    <div className={styles.pageLabel} title={row.left.name}>
                                                        {row.left.name}
                                                    </div>
                                                </div>
                                            ) : (
                                                <span style={{ opacity: 0.5 }}>—</span>
                                            )}
                                        </div>

                                        {/* 右ページ (前P) */}
                                        <div className={row.right ? styles.rightCell : `${styles.rightCell} ${styles.emptyCell}`}>
                                            {row.right ? (
                                                <div className={styles.pageCard}>
                                                    <span className={styles.pageNumberTag}>
                                                        {row.right.pageNum === 1 ? '表紙 P1 (右)' : `P${row.right.pageNum} (右)`}
                                                    </span>
                                                    {row.right.type === 'blank' ? (
                                                        <div className={styles.blankThumb}>📄 白紙</div>
                                                    ) : row.right.previewUrl ? (
                                                        <img src={row.right.previewUrl} alt={row.right.name} className={styles.thumbImg} />
                                                    ) : (
                                                        <div className={styles.blankThumb}>🖼️ 画像</div>
                                                    )}
                                                    <div className={styles.pageLabel} title={row.right.name}>
                                                        {row.right.name}
                                                    </div>
                                                </div>
                                            ) : (
                                                <span style={{ opacity: 0.5 }}>—</span>
                                            )}
                                        </div>
                                    </div>
                                ));
                            })()}
                        </div>
                    </div>

                    {/* オプションパネル */}
                    <div className={styles.optionsPanel}>
                        <div className={styles.optionTitle}>⚙️ PDF構成 ＆ 頒布用オプション</div>
                        
                        <div className={styles.optionGroup}>
                            <label className={styles.checkboxLabel}>
                                <input 
                                    type="checkbox" 
                                    checked={insertBlankAfterCover}
                                    onChange={e => setInsertBlankAfterCover(e.target.checked)}
                                />
                                <span>表紙の裏 (2P目) に白紙を挿入する （※表2遊び紙補完 / 本文見開き左右ズレ防止）</span>
                            </label>
                            <label className={styles.checkboxLabel}>
                                <input 
                                    type="checkbox" 
                                    checked={insertBlankBeforeBack}
                                    onChange={e => setInsertBlankBeforeBack(e.target.checked)}
                                />
                                <span>裏表紙のすぐ手前（最後の1ページ前）に白紙を挿入する （※表3遊び紙補完 / 裏表紙の単独表示）</span>
                            </label>
                        </div>

                        <hr style={{ border: 'none', borderTop: '1px solid var(--glass-border)', margin: '0.2rem 0' }} />

                        <div className={styles.inputGrid}>
                            <div className={styles.field}>
                                <label>Web頒布用軽量化 (リサイズ)</label>
                                <select 
                                    value={resizeWeb ? webMaxDimension : 0} 
                                    onChange={e => {
                                        const val = Number(e.target.value);
                                        if (val === 0) {
                                            setResizeWeb(false);
                                        } else {
                                            setResizeWeb(true);
                                            setWebMaxDimension(val);
                                        }
                                    }}
                                >
                                    <option value={2160}>Web軽量化: 長辺 2160px (BOOTH/DLsite推奨・爆速表示)</option>
                                    <option value={1920}>Web軽量化: 長辺 1920px (高圧縮・低容量)</option>
                                    <option value={0}>元解像度のまま保存 (無劣化最高画質・容量大きめ)</option>
                                </select>
                            </div>

                            <div className={`${styles.field} ${!resizeWeb ? styles.disabledField : ''}`}>
                                <label>圧縮画質設定 {!resizeWeb && ' (※無効: 再圧縮なし)'}</label>
                                <select 
                                    value={resizeWeb ? jpegQuality : -1}
                                    onChange={e => setJpegQuality(Number(e.target.value))}
                                    disabled={!resizeWeb}
                                >
                                    {!resizeWeb ? (
                                        <option value={-1}>再圧縮なし (100%無劣化保存)</option>
                                    ) : (
                                        <>
                                            <option value={0.92}>標準画質 (92% - バランス重視)</option>
                                            <option value={0.95}>最高画質 (95% - 高精細)</option>
                                            <option value={0.85}>高圧縮 (85% - ファイル容量削減優先)</option>
                                        </>
                                    )}
                                </select>
                            </div>

                            <div className={styles.field}>
                                <label>作品タイトル (PDFプロパティ)</label>
                                <input 
                                    type="text" 
                                    value={title} 
                                    onChange={e => setTitle(e.target.value)}
                                    placeholder="例: 同人誌タイトル"
                                />
                            </div>

                            <div className={styles.field}>
                                <label>著者 / サークル名 (PDFプロパティ)</label>
                                <input 
                                    type="text" 
                                    value={author} 
                                    onChange={e => setAuthor(e.target.value)}
                                    placeholder="例: サークル名 / 作者名"
                                />
                            </div>
                        </div>
                    </div>

                    {/* PDF作成実行ボタン */}
                    <button 
                        className={styles.executeBtn}
                        onClick={handleGeneratePdf}
                        disabled={isGenerating || isAnalyzing}
                    >
                        <span>📕 この内容で電子書籍PDFを作成してダウンロード</span>
                    </button>
                </>
            )}
        </div>
    );
};
