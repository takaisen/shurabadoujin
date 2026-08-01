import React from 'react';
import styles from './GuideModal.module.css';

interface GuideModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export const GuideModal: React.FC<GuideModalProps> = ({ isOpen, onClose }) => {
    if (!isOpen) return null;

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.modal} onClick={e => e.stopPropagation()}>
                <div className={styles.header}>
                    <h3 className={styles.title}>📖 原稿判定ガイド (完全詳細版)</h3>
                    <button className={styles.closeBtn} onClick={onClose}>✕</button>
                </div>
                <div className={styles.body}>
                    <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                        当ツールでは、印刷所で事故（再書き出し・不備連絡・印刷ズレ等）が起こりやすいポイントを自動解析し、4段階のレベルで診断します。
                    </p>

                    {/* ERROR */}
                    <div className={styles.section}>
                        <div className={`${styles.sectionTitle} ${styles.errorTitle}`}>
                            🔴 [ERROR] 印刷不可・要修正
                        </div>
                        <ul className={styles.itemList}>
                            <li>
                                <div className={styles.itemLabel}>サイズ規格外</div>
                                <div className={styles.itemDesc}>
                                    B5/A4（仕上がり・塗り足し含む）の標準ピクセル寸法に合致しない場合。キャンバス設定ミスやWeb表示用解像度（72/96dpi）で作られた可能性が高いため、正しい原稿用紙設定での再作成が必要です。
                                </div>
                            </li>
                            <li>
                                <div className={styles.itemLabel}>単一色・真っ白検知</div>
                                <div className={styles.itemDesc}>
                                    画面全体が真っ白、または単一色で構成されています。レイヤーの非表示保存ミスや、出力範囲ミスの恐れがあります。
                                </div>
                            </li>
                        </ul>
                    </div>

                    {/* WARN */}
                    <div className={styles.section}>
                        <div className={`${styles.sectionTitle} ${styles.warnTitle}`}>
                            🟡 [WARN] 要確認・トラブル注意
                        </div>
                        <ul className={styles.itemList}>
                            <li>
                                <div className={styles.itemLabel}>透過（アルファチャンネル）検知</div>
                                <div className={styles.itemDesc}>
                                    背景が透明（Alpha &lt; 255）な箇所が存在します。印刷時に透過部分が黒く塗りつぶされたり意図しない表示になる恐れがあるため、「背景」を白で結合することを推奨します。
                                </div>
                            </li>
                            <li>
                                <div className={styles.itemLabel}>PSDレイヤー未統合</div>
                                <div className={styles.itemDesc}>
                                    PSDファイル内に複数レイヤーが残っている、または「背景」レイヤー化されていない状態です。フォントの化けやレイヤー非表示不備を防ぐため統合を推奨します。
                                </div>
                            </li>
                            <li>
                                <div className={styles.itemLabel}>600dpiのカラー保存</div>
                                <div className={styles.itemDesc}>
                                    カラー原稿を600dpiで保存すると容量が肥大化します（カラー本文・表紙は350dpiが推奨です）。
                                </div>
                            </li>
                            <li>
                                <div className={styles.itemLabel}>350dpiでの表現色選択（モノクロ2階調 vs グレースケール）</div>
                                <div className={styles.itemDesc}>
                                    • <b>モノクロ2階調（トーン・網点）</b>: 350dpiで書き出すとトーンのモアレ（干渉縞）や主線のジャギが発生しやすいため【600dpi必須/推奨】です。<br/>
                                    • <b>グレースケール（水彩・ボカシ・グラデ）</b>: 350dpiでも印刷可能ですが、<b>ペン線のクッキリ感や小さなセリフの解像感を重視する場合はグレースケールでも【600dpi推奨】</b>となります。
                                </div>
                            </li>
                        </ul>
                    </div>

                    {/* INFO */}
                    <div className={styles.section}>
                        <div className={`${styles.sectionTitle} ${styles.infoTitle}`}>
                            🔵 [INFO] 参考情報・アドバイス
                        </div>
                        <ul className={styles.itemList}>
                            <li>
                                <div className={styles.itemLabel}>カラーモード形式と中身の差分</div>
                                <div className={styles.itemDesc}>
                                    RGB保存されていますが画素走査の結果「実質モノクロ原稿」と判明した場合などの通知。そのままでも印刷可能ですが、「表現色: グレースケール/モノクロ」で書き出すとファイル容量を劇的に軽量化できます。
                                </div>
                            </li>
                            <li>
                                <div className={styles.itemLabel}>DPIメタデータ乖離・不在</div>
                                <div className={styles.itemDesc}>
                                    ピクセルサイズ自体は600dpi等の規格に適合していても、画像ヘッダーに「72dpi/96dpi」と記録されている場合（Web出力機能の自動付与等）。印刷所によっては警告対象になる場合があるための補足案内です。
                                </div>
                            </li>
                        </ul>
                    </div>

                    {/* OK */}
                    <div className={styles.section}>
                        <div className={`${styles.sectionTitle} ${styles.okTitle}`}>
                            🟢 [OK] 正常
                        </div>
                        <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                            すべての寸法・色彩・解像度・レイヤー条件が同人誌印刷所の入稿規格に合致しています。
                        </p>
                    </div>

                </div>
            </div>
        </div>
    );
};
