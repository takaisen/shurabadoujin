import React, { useState } from 'react';
import styles from './FaqSection.module.css';

export const FaqSection: React.FC = () => {
    const [allOpen, setAllOpen] = useState(false);

    const toggleAll = () => {
        setAllOpen(prev => !prev);
    };

    return (
        <div className={styles.container}>
            <div className={styles.headerBox}>
                <div>
                    <h3 className={styles.title}>❓ よくある質問・FAQガイド</h3>
                    <p className={styles.subtitle}>
                        データの安全性から各ツールの使い方・注意点まで、よくある疑問と対策をまとめました。
                    </p>
                </div>
                <button className={styles.toggleAllBtn} onClick={toggleAll}>
                    {allOpen ? '▲ すべて折りたたむ' : '▼ すべて展開する'}
                </button>
            </div>

            {/* 1. 全ツール共通 */}
            <div className={styles.categoryGroup}>
                <h4 className={styles.categoryTitle}>🌐 全ツール共通 (データ安全・対応形式・基本仕様)</h4>
                <div className={styles.faqList}>
                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>アップロードした原稿データが外部サーバーに送信・流出したりしませんか？</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                <p><b>データは一切送信されません。安全な端末内処理です。</b></p>
                                画像の解析・検証・トリミング・縮小・JPG変換・ZIP展開などの全処理は、お使いの端末（PC・スマホ等）のブラウザ内部（JavaScript）だけで完了します。原稿データや画像が外部サーバーへ送信・アップロードされることはありませんので、未公開原稿や成人向け作品も安心してお使いいただけます。
                            </div>
                        </div>
                    </details>

                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>CLIP STUDIOの「.clip」ファイルはそのまま読み込めますか？</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                <b>.clip形式は非対応となっております。</b><br />
                                .clipはCLIP STUDIO独自形式のため、ブラウザでの直接読み込みに対応しておりません。クリスタの「ファイル」→「画像を統合して書き出し」メニュー等から、<b>PSD・PNG・TIFF</b> などの汎用形式に書き出してからご使用ください。
                            </div>
                        </div>
                    </details>

                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>フォルダやZIPファイルをそのまま一括ドロップできますか？</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                <b>一括ドロップに対応しています！</b><br />
                                1冊分の原稿が入ったフォルダやZIPファイルをまるごとドラッグ＆ドロップすると、中の画像データを自動抽出して順番に一括チェック・一括変換できます。
                            </div>
                        </div>
                    </details>

                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>Macで作成したZIP（__MACOSXフォルダが入っている）でも大丈夫ですか？</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                <b>自動で排除されますので問題ありません。</b><br />
                                Mac特有のシステム用隠しファイル（`__MACOSX` や `.DS_Store` 等）は自動的にスキップし、原稿の画像データのみをピックアップして処理します。
                            </div>
                        </div>
                    </details>

                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>R-18・成人向け同人誌や二次創作の原稿でも安心して使えますか？</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                <b>安心してご利用いただけます。</b><br />
                                端末内のみで完了する仕組みのため、どんなジャンルや作品内容であっても外部へデータやログが残る心配はありません。
                            </div>
                        </div>
                    </details>
                </div>
            </div>

            {/* 2. ツール1：同人原稿一発チェッカー */}
            <div className={styles.categoryGroup}>
                <h4 className={styles.categoryTitle}>🔍 ツール1：同人原稿一発チェッカー (B5用) について</h4>
                <div className={styles.faqList}>
                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>判定結果のアイコン（🔴ERROR / 🟡WARN / 🔵INFO / 🟢OK）の意味は？</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                <ul className={styles.highlightList}>
                                    <li>🔴 <b>ERROR</b>: サイズ規格外や画面全白紙など、修正が必要な項目です。</li>
                                    <li>🟡 <b>WARN</b>: 背景透過やPSD未統合など、印刷の仕上がりや容量に影響しやすい注意項目です。</li>
                                    <li>🔵 <b>INFO</b>: 72/96dpiメタデータ付与など、印刷自体は可能ですが参考になる補足情報です。</li>
                                    <li>🟢 <b>OK</b>: 原稿規格・サイズ・解像度ともにクリアしている状態です。</li>
                                </ul>
                            </div>
                        </div>
                    </details>

                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>B5同人誌の標準ピクセルサイズとDPIを教えてください。</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                B5原稿（塗り足し3mm付き）の標準ピクセル数は以下の通りです：
                                <ul className={styles.highlightList}>
                                    <li><b>カラー本文・表紙 (350dpi)</b>: 2591 × 3624 px</li>
                                    <li><b>モノクロ本文 (600dpi)</b>: 4441 × 6213 px</li>
                                    <li><b>B5仕上がり実寸 (350dpi)</b>: 2508 × 3541 px （塗り足しカット後）</li>
                                    <li><b>B5仕上がり実寸 (600dpi)</b>: 4299 × 6071 px （塗り足しカット後）</li>
                                </ul>
                            </div>
                        </div>
                    </details>

                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>「透過検知（背景が透明）」が出ました。どう修正すればいいですか？</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                背景が透明なまま印刷所に入稿すると、印刷機や処理の仕様によって<b>透明部分が思わぬ形で白や黒に塗りつぶされる</b>ことがあります。最下層に「白で塗りつぶした背景レイヤー」を作成して画像を統合してから保存するのが安心です。
                            </div>
                        </div>
                    </details>

                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>「PSD未統合注意」が出ました。未統合のままだとどうなりますか？</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                未統合レイヤーのまま入稿すると、印刷所の環境で開いた際に<b>フォントが置き換わったり、非表示レイヤーが印刷されてしまう</b>トラブルが起きやすくなります。入稿用PSDは「画像を統合」して1枚の背景レイヤーにしておくと確実です。
                            </div>
                        </div>
                    </details>

                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>「350dpiで実質モノクロ2階調の原稿です」と警告（WARN）が出ました。</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                モノクロ2階調（トーン・網点）の本文原稿を350dpiで書き出すと、印刷時に<b>線のジャギ（ギザギザ）やトーンのモアレ（干渉模様）が出やすくなります。</b>網点トーンを使用する本文は <b>600dpi</b> で作成・保存することをおすすめします。
                            </div>
                        </div>
                    </details>

                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>「72dpi / 96dpi メタデータ参考」の通知（INFO）が出ました。印刷できますか？</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                <b>ピクセル数が規定を満たしていれば印刷できます。</b><br />
                                「Web用に保存」等を行うと、画像ヘッダーに自動的に `72dpi` という数値情報が付与されることがあります。ピクセル数自体が規定通り（例: 2591x3624px等）であれば高画質で印刷されますのでご安心ください。
                            </div>
                        </div>
                    </details>
                </div>
            </div>

            {/* 3. ツール2：同人原稿一発Web頒布変換 */}
            <div className={styles.categoryGroup}>
                <h4 className={styles.categoryTitle}>🖼️ ツール2：同人原稿一発Web頒布変換 (B5用) について</h4>
                <div className={styles.faqList}>
                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>「ノド除去・見開き結合」とはどんな処理ですか？</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                印刷用見開きデータには中央のノド側にも塗り足しが含まれています。そのままWeb公開すると中央に余計な白隙間ができてしまいます。本ツールは<b>塗り足し・ノドの重複領域を自動計算してカットし、きれいにつながった1枚の見開き画像に自動結合</b>します。
                            </div>
                        </div>
                    </details>

                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>見開きページを「左右2ページに分割して保存」することもできますか？</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                <b>可能です。</b><br />
                                変換ツールの「見開きページの処理」設定で<b>「左右2ページに分割して保存 (_L, _R)」</b>や<b>「【両方保存】見開き結合版と左右2ページ分割版の両方を別名出力」</b>を選択して実行できます。
                            </div>
                        </div>
                    </details>

                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>CMYK形式の原稿をWeb変換したら色味が変わってしまいました。</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                CMYK（印刷インク用）からRGB（Web・モニター表示用）への色変換は分光補正を行っておりますが、仕様上<b>色味がズレる可能性があります</b>。色合いにこだわりたい場合は、あらかじめPhotoshopやCLIP STUDIO等でRGBに変換・色調整したデータをご用意いただくことをおすすめします。
                            </div>
                        </div>
                    </details>

                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>Web頒布用JPG変換のおすすめの出力サイズ（縦幅指定）は？</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                規定値の <b>2160px（4K / iPad・タブレット電子書籍標準）</b> がおすすめです。拡大しても線画やセリフが潰れず綺麗に鑑賞できます。SNSやWebサイトで軽量に公開したい場合は 1440px 〜 1920px もおすすめです。
                            </div>
                        </div>
                    </details>

                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>「トーンの干渉縞（モアレ）を自動抑制する」機能とは何ですか？</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                600dpiのモノクロ本文（トーン網点）をモニター解像度（2160px等）に縮小する際、画面表示の干渉でモアレが発生しやすくなります。このオプションを有効にすると、Lanczos縮小の前に<b>微小なフィルターを適用し、トーンの質感を残しつつモアレをなめらかに緩和</b>します。
                            </div>
                        </div>
                    </details>
                </div>
            </div>

            {/* 4. ツール3：同人JPG超速PDF化 */}
            <div className={styles.categoryGroup}>
                <h4 className={styles.categoryTitle}>📕 ツール3：同人JPG超速PDF化 について</h4>
                <div className={styles.faqList}>
                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>なぜ電子書籍ビューアで開いたときに「右開き・見開き」で表示されるのですか？</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                本ツールは作成するPDF内部に初期表示メタデータ（<b>`右開き Direction: R2L`</b> および <b>`表紙付き見開き PageLayout: TwoPageRight`</b>）を自動埋め込みしています。Acrobat ReaderやSideBooks等の主要ビューアで開いた瞬間に、手動設定なしで紙の本と同じ開き方で表示されます。
                            </div>
                        </div>
                    </details>

                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>「表紙の裏(2P目)に白紙を挿入」「裏表紙のすぐ手前に白紙を挿入」トグルは何のためにありますか？</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                電子書籍ビューアで見開き表示した際、本文の左右が1ページ分ズレて漫画の見開きコマ割りが崩壊する事故を防止するためです。表紙（1P目）の裏に白紙（表2遊び紙）を補完し、最後の裏表紙の直前にも白紙（表3遊び紙）を挟むことで、<b>紙の本と完全に同じ左右見開き配置</b>を実現できます。
                            </div>
                        </div>
                    </details>

                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>元のJPG画像が画質劣化したり再圧縮されたりしませんか？</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                入力されたJPG画像がすでに指定サイズ（2160px等）以下であれば、画像データのデコードや再圧縮を一切行わず、<b>元のファイルデータのまま無劣化（100%同クオリティ）でPDF内にダイレクト埋め込み</b>されます。画質が落ちる心配はありません。
                            </div>
                        </div>
                    </details>

                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>印刷用の原稿（PSDや塗り足し付きデータ）からPDFにしたい場合はどうすればいいですか？</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                印刷所用の原稿（PSD等）には不要な塗り足しやノドが含まれています。まず隣のタブの<b>「同人原稿一発Web頒布変換 (B5用)」</b>を使って塗り足しを切ったWeb用JPGフォルダを作成し、そのJPGフォルダを本ツールにドロップしてPDF化することをおすすめします。
                            </div>
                        </div>
                    </details>

                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>作成したPDFをBOOTHやDLsite等で自家頒布しても問題ありませんか？</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                <b>全く問題ありません。</b><br />
                                権利関係や外部送信・制限等は一切ありません。完成したPDFファイルをBOOTH、DLsite、FANBOX、Ci-en等で電子書籍としてご自由に頒布・配信していただけます。
                            </div>
                        </div>
                    </details>
                </div>
            </div>

            {/* 5. ツール4：画像サイズ＆形式一発変換 (汎用) */}
            <div className={styles.categoryGroup}>
                <h4 className={styles.categoryTitle}>📏 ツール4：画像サイズ＆形式一発変換 (汎用) について</h4>
                <div className={styles.faqList}>
                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>どんな画像形式（フォーマット）に一括変換できますか？</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                入力は <b>PSD, PNG, JPG, WebP, TIFF, ZIP</b> に対応し、出力は <b>JPG / PNG / WebP</b> のいずれかへ一括変換できます。
                            </div>
                        </div>
                    </details>

                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>リサイズ指定（縦幅・横幅・長辺・拡大縮小率）の違いを教えてください。</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                <ul className={styles.highlightList}>
                                    <li><b>縦幅指定 (px)</b>: 画像の縦の長さを揃えてリサイズします（アスペクト比固定）。</li>
                                    <li><b>横幅指定 (px)</b>: 画像の横の長さを揃えてリサイズします（アスペクト比固定）。</li>
                                    <li><b>長辺指定 (px)</b>: 縦画像・横画像が混ざっていても、長い方の辺を指定ピクセル数以下に揃えます。</li>
                                    <li><b>拡大縮小率 (%)</b>: 50%や200%など指定した割合でサイズを変更します。</li>
                                </ul>
                            </div>
                        </div>
                    </details>

                    <details className={styles.faqItem} open={allOpen}>
                        <summary className={styles.summary}>
                            <span className={styles.qBadge}>Q</span>
                            <span className={styles.questionText}>「📁 フォルダへ直接一括保存 (ZIP解凍不要)」ボタンが表示されません。</span>
                            <span className={styles.chevron}>▼</span>
                        </summary>
                        <div className={styles.answer}>
                            <span className={styles.aBadge}>A</span>
                            <div className={styles.answerContent}>
                                フォルダへ直接保存する機能は、モダンブラウザの API（Google Chrome、Microsoft Edge 等）に対応しています。Safariやスマートフォンブラウザでは非対応のため、<b>「📦 全ファイルをZIPでダウンロード」</b> ボタンをご利用ください。
                            </div>
                        </div>
                    </details>
                </div>
            </div>
        </div>
    );
};
