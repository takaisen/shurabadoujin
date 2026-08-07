import React, { useState } from 'react';
import styles from './App.module.css';
import { LintChecker } from './components/LintChecker';
import { ImageConverter } from './components/ImageConverter';
import { SimpleImageResizer } from './components/SimpleImageResizer';
import { PdfMaker } from './components/PdfMaker';
import { FaqSection } from './components/FaqSection';

type ToolType = 'lint' | 'convert' | 'resize' | 'pdf' | 'qa';

function getInitialTool(): ToolType {
  const hash = window.location.hash.replace('#', '').toLowerCase();
  if (hash === 'convert' || hash === 'resize' || hash === 'pdf' || hash === 'lint' || hash === 'qa' || hash === 'faq') {
    return hash === 'faq' ? 'qa' : (hash as ToolType);
  }
  return 'lint';
}

function App() {
  const [activeTool, setActiveTool] = useState<ToolType>(getInitialTool);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('doujin_theme') as 'light' | 'dark') || 'light';
  });

  const changeTool = (tool: ToolType) => {
    setActiveTool(tool);
    window.history.replaceState(null, '', `#${tool}`);
  };

  React.useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '').toLowerCase();
      if (hash === 'convert' || hash === 'resize' || hash === 'lint' || hash === 'qa' || hash === 'faq') {
        setActiveTool(hash === 'faq' ? 'qa' : (hash as ToolType));
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  React.useEffect(() => {
    window.history.replaceState(null, '', `#${activeTool}`);
  }, []);

  React.useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('doujin_theme', theme);
  }, [theme]);

  React.useEffect(() => {
    const preventDefaultDrop = (e: DragEvent) => {
      e.preventDefault();
    };
    window.addEventListener('dragover', preventDefaultDrop, false);
    window.addEventListener('drop', preventDefaultDrop, false);
    return () => {
      window.removeEventListener('dragover', preventDefaultDrop);
      window.removeEventListener('drop', preventDefaultDrop);
    };
  }, []);

  const [isDesktopModalOpen, setIsDesktopModalOpen] = useState(false);
  const isElectron = /electron/i.test(navigator.userAgent);

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  return (
    <div className="animate-fade-in">
      <header className={styles.header}>
        <div className={styles.titleGroup}>
          <h1 className={styles.title}>
            限界同人各位へ捧ぐ時短ツール群です。 <span className={styles.titleBadge}>{isElectron ? 'WIN PRO' : 'WEB PRO'}</span>
          </h1>
          <p className={styles.subtitle}>
            エラー確認やサイズ調整を一瞬で終わらせて、浮いた時間はぜんぶ原稿のクオリティに全振り出来ます！<br />
            1秒でも長く推しの美しい顔面を描き込んでくださいね。もう『時間がない』なんて言い訳は許しませんよ？（ﾆｯｺﾘ）
          </p>
        </div>

        <div className={styles.headerActions}>
          {!isElectron && (
            <button className={styles.desktopAppBtn} onClick={() => setIsDesktopModalOpen(true)}>
              💻 ダウンロード版 (.exe) のご案内
            </button>
          )}
          <a
            href="https://docs.google.com/forms/d/e/1FAIpQLSc4I3ZCMaHopQqdPhVpQwvowIBzJ8tEGZZiRnObMBnq3ms1Qg/viewform"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.feedbackBtn}
            title="ご意見・ご感想・不具合報告フォームを開きます"
          >
            ✉️ ご意見・ご感想
          </a>
          <button className={styles.themeToggleBtn} onClick={toggleTheme}>
            {theme === 'light' ? '🌙 ダークテーマ' : '☀️ ライトテーマ'}
          </button>
        </div>
      </header>

      <div className={styles.tabs}>
        <button 
          className={`${styles.tab} ${activeTool === 'lint' ? styles.active : ''}`}
          onClick={() => changeTool('lint')}
        >
          同人原稿一発チェッカー (B5用)
        </button>
        <button 
          className={`${styles.tab} ${activeTool === 'convert' ? styles.active : ''}`}
          onClick={() => changeTool('convert')}
        >
          同人原稿一発Web頒布変換 (B5用)
        </button>
        <button 
          className={`${styles.tab} ${styles.tabMedium} ${activeTool === 'pdf' ? styles.active : ''}`}
          onClick={() => changeTool('pdf')}
        >
          <span>📕 同人JPG超速PDF化</span>
          <span style={{ fontSize: '0.74rem', fontWeight: 700 }}>（NEW!）</span>
        </button>
        <button 
          className={`${styles.tab} ${styles.tabSmall} ${activeTool === 'resize' ? styles.active : ''}`}
          onClick={() => changeTool('resize')}
        >
          <span>画像サイズ＆形式</span>
          <span>一発変換 (汎用)</span>
        </button>
        <button 
          className={`${styles.tab} ${styles.tabCompact} ${activeTool === 'qa' ? styles.active : ''}`}
          onClick={() => changeTool('qa')}
        >
          ❓ Q&A
        </button>
      </div>

      <main className={styles.content}>
        {activeTool === 'lint' && (
          <div className="glass-panel" style={{ padding: '1.5rem 2rem' }}>
            <h2 style={{ marginBottom: '0.5rem' }}>同人原稿一発チェッカー (B5用)</h2>
            <div style={{ color: 'var(--accent-color)', fontWeight: '600', fontSize: '0.95rem', marginBottom: '0.75rem' }}>
              印刷所への入稿を控えた方や、アンソロ・合同誌の原稿チェックで修羅場を迎えている限界同人各位へ捧ぐ
            </div>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: '1.6', marginBottom: '1.5rem' }}>
              <p style={{ margin: '0 0 0.5rem 0' }}>
                原稿のサイズ（ピクセル数・DPI解像度）、色設定、PSDの未統合レイヤーなどを自動で調べ、印刷所入稿時のエラーやトラブルを防止します。
              </p>
              <div style={{ background: 'var(--table-hover-bg)', borderLeft: '3px solid var(--accent-color)', padding: '0.6rem 1rem', borderRadius: '4px', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                <div>💡 <b>おすすめ</b>: 個人誌のチェックだけでなく、<b>合同誌・アンソロ・寄稿の執筆者様へ提出前チェックをお願いしておく</b>ことで、仕様不備による修正・再送の手間を丸ごと省けます！</div>
                <div>💡 <b>ご注意</b>: セリフの誤字脱字やコマ内容の校正、絵の仕上がりチェック等は行われません（サイズ・解像度・色設定などの技術仕様のみをチェックします）。</div>
                <div>🔒 <b>安心</b>: 原稿データが外部へ送信されることは一切ありません。全てお使いの端末（PC・スマホ等）の中で安全に処理されます。</div>
              </div>
            </div>
            <LintChecker />
          </div>
        )}
        {activeTool === 'convert' && (
          <div className="glass-panel" style={{ padding: '1.5rem 2rem' }}>
            <h2 style={{ marginBottom: '0.5rem' }}>同人原稿一発Web頒布変換 (B5用)</h2>
            <div style={{ color: 'var(--accent-color)', fontWeight: '600', fontSize: '0.95rem', marginBottom: '0.75rem' }}>
              邪魔な塗り足しとかがある原稿データを一括で変換したい限界同人各位に捧ぐ
            </div>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: '1.6', marginBottom: '1.5rem' }}>
              <p style={{ margin: '0 0 0.5rem 0' }}>
                印刷所用のB5同人原稿（PSD/PNG/TIFF/ZIP）の要らない部分（塗り足し、ノドなど）を自動で切って、DLsite・BOOTH等で使える高画質電子書籍用JPG/ZIPに一括変換します。
              </p>
              <div style={{ background: 'var(--table-hover-bg)', borderLeft: '3px solid var(--accent-color)', padding: '0.6rem 1rem', borderRadius: '4px', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                <div>🔒 <b>安心</b>: 画像の加工・高画質変換処理は全てお使いの端末（PC・スマホ等）の中で完結します。外部送信はありません。</div>
                <div>⚠️ <b>CMYK原稿について</b>: 変換可能ですが、仕様上、色味がズレる可能性があります。試して「納得いかない」場合はあらかじめRGBに変換してから御使用下さい。</div>
              </div>
            </div>
            <ImageConverter />
          </div>
        )}
        {activeTool === 'resize' && (
          <div className="glass-panel" style={{ padding: '1.5rem 2rem' }}>
            <h2 style={{ marginBottom: '0.5rem' }}>画像サイズ＆形式一発変換 (汎用)</h2>
            <div style={{ color: 'var(--accent-color)', fontWeight: '600', fontSize: '0.95rem', marginBottom: '0.75rem' }}>
              とにかく画像のサイズ・形式を一括変換したい限界同人各位に捧ぐ
            </div>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: '1.6', marginBottom: '1.5rem' }}>
              <p style={{ margin: '0 0 0.5rem 0' }}>
                縦幅・横幅・長辺ピクセル指定や拡大縮小率（%）によるリサイズ、およびJPG/PNG/WebPへのフォーマット一括変換を端末内で高速処理します。
              </p>
              <div style={{ background: 'var(--table-hover-bg)', borderLeft: '3px solid var(--accent-color)', padding: '0.6rem 1rem', borderRadius: '4px', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                <div>🔒 <b>安心</b>: 全ての画像リサイズ・変換処理はお使いの端末（PC・スマホ等）の中で完結します。外部送信はありません。</div>
                <div>⚠️ <b>CMYK原稿について</b>: 変換可能ですが、仕様上、色味がズレる可能性があります。試して「納得いかない」場合はあらかじめRGBに変換してから御使用下さい。</div>
              </div>
            </div>
            <SimpleImageResizer />
          </div>
        )}
        {activeTool === 'pdf' && (
          <div className="glass-panel" style={{ padding: '1.5rem 2rem' }}>
            <h2 style={{ marginBottom: '0.5rem' }}>同人JPG超速PDF化</h2>
            <div style={{ color: 'var(--accent-color)', fontWeight: '600', fontSize: '0.95rem', marginBottom: '0.75rem' }}>
              BOOTHやDLsite等で自家頒布する電子書籍用PDFをサクッとまとめたい同人各位へ
            </div>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: '1.6', marginBottom: '1.5rem' }}>
              <p style={{ margin: '0 0 0.5rem 0' }}>
                連番画像やフォルダをドラッグ＆ドロップするだけで、自然順ソート・欠番検知・白紙遊び紙自動補完・右開き見開きレイアウトを付与して1本の電子書籍PDFを作成します。
              </p>
              <div style={{ background: 'var(--table-hover-bg)', borderLeft: '3px solid var(--accent-color)', padding: '0.6rem 1rem', borderRadius: '4px', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                <div>💡 <b>基本想定</b>: 隣の「同人原稿一発Web頒布変換 (B5用)」等で一括生成したJPGフォルダをそのまま突っ込んでPDFにまとめる作業を想定しています。（※他のソフトで切り出した画像や別サイズでも正常に機能します）</div>
                <div>✂️ <b>塗り足しのカットについて</b>: 印刷所用の原稿（PSD等）から塗り足しやノドをカットして電子書籍用JPGにしたい場合は、まず「同人原稿一発Web頒布変換 (B5用)」をご利用ください。</div>
                <div>📖 <b>紙の本と同じ形式</b>: PDF内部に「右開き (R2L)」および「表紙付き見開き (TwoPageRight)」の初期表示メタデータを自動埋め込みするため、ビューアで開いた瞬間に紙の本と同じ開き方で表示されます。</div>
                <div>🔒 <b>安心</b>: PDF結合・処理は全てお使いの端末（PC・スマホ等）の中で完結します。データが外部へ送信される心配は一切ありません。</div>
              </div>
            </div>
            <PdfMaker />
          </div>
        )}
        {activeTool === 'qa' && (
          <div className="glass-panel" style={{ padding: '1.5rem 2rem' }}>
            <FaqSection />
          </div>
        )}
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerCircle}>© サークルしゅらばかいぜん</div>
        <div>同人原稿一発チェッカー (B5用 Web版) — 完全端末内処理 / GitHub Pages対応</div>
      </footer>

      {/* デスクトップアプリ案内モーダル */}
      {isDesktopModalOpen && (
        <div className={styles.modalOverlay} onClick={() => setIsDesktopModalOpen(false)}>
          <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div className={styles.modalTitle}>
                <span>💻 ダウンロード版 (.exe / Windows用) のご案内</span>
              </div>
              <button className={styles.modalCloseBtn} onClick={() => setIsDesktopModalOpen(false)}>✕</button>
            </div>
            <div className={styles.modalBody}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem' }}>
                <b style={{ fontSize: '1.05rem' }}>同人原稿一発ツール (Windowsオフライン版)</b>
                <span className={styles.versionBadge}>v1.0.0 (Web版と完全同体)</span>
              </div>

              {/* 先頭：最新版ダウンロードボタン */}
              <div style={{ textAlign: 'center', margin: '0.4rem 0' }}>
                <a 
                  href="https://github.com/takaisen/shurabadoujin/releases/download/v1.0.0/DoujinTools_v1.0_win-x64.zip" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className={styles.downloadMainBtn}
                >
                  📥 最新版を直接ダウンロード (DoujinTools_v1.0_win-x64.zip)
                </a>
              </div>

              {/* 容量に関するご注意（約300MB） */}
              <div className={styles.sizeNoticeBox}>
                ⚠️ <b>ファイル容量に関するご注意 (約300MB):</b><br />
                ダウンロード版はネット接続がないオフライン環境（イベント会場や締め切り直前の修羅場等）でも単体で超高速動作するよう専用実行環境を含んでいます。そのため、<b>展開時のフォルダ全体サイズが約300MBと大きめ</b>になっております。できるだけWi-Fi環境でのダウンロードをおすすめいたします。
              </div>

              <div className={styles.featureBox}>
                <h4>🌐 Web版とダウンロード版の同一性について</h4>
                <ul className={styles.featureList}>
                  <li><b>100%同一の処理エンジン</b>: Web版とダウンロード版（.exe）は全く同じJavaScript/TypeScriptロジック・Japan Color 2001分光色補正エンジンで動作しています。どちらをお使いいただいても判定結果や変換画像は100%完全一致します。</li>
                  <li><b>100%オフライン・完全端末内動作</b>: ネット接続のない環境でも単体で起動・超高速動作します。原稿データや画像が外部サーバーへ送信・アップロードされる心配は一切ありません。</li>
                  <li><b>快適なローカル操作</b>: 大量のPSD・TIFF・ZIP・原稿フォルダの一括ドラッグ＆ドロップや超高速変換がローカルで快適に行えます。</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
