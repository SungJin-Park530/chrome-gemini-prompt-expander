(() => {
  const INJECTED_ATTR = 'data-wide-expander-injected';

  // 제미나이 코드 블록 내부의 실제 렌더링 색상 맵을 추출해 스타일 문자열로 변환
  function cloneHighlightedHtml(sourceCodeEl) {
    const clone = sourceCodeEl.cloneNode(true);
    const origSpans = sourceCodeEl.querySelectorAll('span');
    const cloneSpans = clone.querySelectorAll('span');

    origSpans.forEach((origSpan, idx) => {
      const computed = window.getComputedStyle(origSpan);
      if (cloneSpans[idx]) {
        cloneSpans[idx].style.color = computed.color;
        if (computed.fontWeight === '700' || computed.fontWeight === 'bold') {
          cloneSpans[idx].style.fontWeight = 'bold';
        }
        if (computed.fontStyle === 'italic') {
          cloneSpans[idx].style.fontStyle = 'italic';
        }
      }
    });

    return clone.innerHTML;
  }

  // 1. 확대 모달(Shadow DOM) 생성
  function openWidePreview(highlightedHtml, rawText, langLabel) {
    const existingHost = document.getElementById('gemini-wide-preview-host');
    if (existingHost) existingHost.remove();

    const host = document.createElement('div');
    host.id = 'gemini-wide-preview-host';
    const shadow = host.attachShadow({ mode: 'open' });

    shadow.innerHTML = `
      <style>
        .backdrop {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.75);
          backdrop-filter: blur(4px);
          z-index: 999999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          box-sizing: border-box;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        }
        .modal {
          width: min(1240px, 92vw);
          height: 85vh;
          background: #18191c;
          color: #e3e5e8;
          border: 1px solid #383a40;
          border-radius: 12px;
          display: flex;
          flex-direction: column;
          box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
          overflow: hidden;
        }
        .header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px 20px;
          background: #232428;
          border-bottom: 1px solid #383a40;
          user-select: none;
        }
        .title {
          font-size: 14px;
          font-weight: 600;
          color: #f2f3f5;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .badge {
          font-size: 11px;
          font-weight: 500;
          padding: 2px 8px;
          border-radius: 4px;
          background: #383a40;
          color: #b5bac1;
        }
        .lang-badge {
          background: #2b354f;
          color: #8ab4f8;
        }
        .actions {
          display: flex;
          gap: 8px;
        }
        button {
          cursor: pointer;
          border: none;
          border-radius: 6px;
          padding: 6px 14px;
          font-size: 13px;
          font-weight: 500;
          transition: background 0.15s, color 0.15s;
        }
        .btn-copy {
          background: #5865f2;
          color: #ffffff;
        }
        .btn-copy:hover {
          background: #4752c4;
        }
        .btn-copy.copied {
          background: #248046;
        }
        .btn-close {
          background: #383a40;
          color: #dbdee1;
        }
        .btn-close:hover {
          background: #4e5058;
          color: #ffffff;
        }
        .editor-wrapper {
          flex: 1;
          overflow-y: auto;
          padding: 24px;
          background: #18191c;
        }
        .editor-wrapper::-webkit-scrollbar {
          width: 10px;
        }
        .editor-wrapper::-webkit-scrollbar-thumb {
          background: #383a40;
          border-radius: 5px;
        }
        pre.editor {
          margin: 0;
          min-height: 100%;
          outline: none;
          font-family: "JetBrains Mono", "Fira Code", Consolas, "Courier New", monospace;
          font-size: 14px;
          line-height: 1.65;
          white-space: pre-wrap;
          word-break: break-word;
          color: #e3e5e8;
        }
      </style>
      <div class="backdrop" id="backdrop">
        <div class="modal" id="modal">
          <div class="header">
            <div class="title">
              <span>프롬프트 와이드 프리뷰</span>
              ${langLabel ? `<span class="badge lang-badge">${langLabel}</span>` : ''}
              <span class="badge">클릭하여 직접 수정 가능 · ESC 닫기</span>
            </div>
            <div class="actions">
              <button class="btn-copy" id="copyBtn">전체 복사</button>
              <button class="btn-close" id="closeBtn">닫기</button>
            </div>
          </div>
          <div class="editor-wrapper">
            <pre class="editor" id="editor" contenteditable="true" spellcheck="false"></pre>
          </div>
        </div>
      </div>
    `;

    const editor = shadow.getElementById('editor');
    const copyBtn = shadow.getElementById('copyBtn');
    const closeBtn = shadow.getElementById('closeBtn');
    const backdrop = shadow.getElementById('backdrop');

    // 신택스 컬러가 살아있는 HTML 주입 (비어있으면 원본 텍스트 폴백)
    if (highlightedHtml && highlightedHtml.trim().length > 0) {
      editor.innerHTML = highlightedHtml;
    } else {
      editor.textContent = rawText;
    }

    const closeModal = () => {
      document.removeEventListener('keydown', onKeyDown);
      host.remove();
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeModal();
    };

    copyBtn.addEventListener('click', async () => {
      // innerText를 사용하여 편집된 텍스트와 줄바꿈을 깔끔하게 복사
      await navigator.clipboard.writeText(editor.innerText);
      copyBtn.textContent = '복사 완료!';
      copyBtn.classList.add('copied');
      setTimeout(() => {
        copyBtn.textContent = '전체 복사';
        copyBtn.classList.remove('copied');
      }, 1500);
    });

    closeBtn.addEventListener('click', closeModal);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    document.addEventListener('keydown', onKeyDown);

    document.body.appendChild(host);
  }

  // 2. 코드 블록 스티키 헤더에 1행 정렬로 확대 버튼 주입
  function injectButtons() {
    const copyButtons = document.querySelectorAll(
      'button[aria-label*="복사"], button[aria-label*="Copy"], button[mattooltip*="복사"], button[mattooltip*="Copy"]'
    );

    copyButtons.forEach((copyBtn) => {
      const codeContainer = copyBtn.closest('code-block, pre, .code-block');
      if (!codeContainer || codeContainer.hasAttribute(INJECTED_ATTR)) return;

      // 복사 버튼의 툴팁 래퍼를 벗어나, 다운로드+복사 버튼을 모두 품은 상위 Flex 컨테이너 탐색
      let actionBar = copyBtn.parentElement;
      while (
        actionBar &&
        actionBar !== codeContainer &&
        actionBar.querySelectorAll('button').length < 2
      ) {
        actionBar = actionBar.parentElement;
      }

      if (!actionBar || actionBar === codeContainer) {
        actionBar = copyBtn.parentElement;
      }

      codeContainer.setAttribute(INJECTED_ATTR, 'true');

      // 1행 가로 나열 강제 (2x2 격자 현상 해결)
      Object.assign(actionBar.style, {
        display: 'inline-flex',
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'nowrap',
        gap: '4px'
      });

      const expandBtn = document.createElement('button');
      expandBtn.type = 'button';
      expandBtn.title = '넓은 창으로 보기 (강제 줄바꿈)';
      expandBtn.setAttribute('aria-label', '넓은 창으로 보기');

      Object.assign(expandBtn.style, {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '32px',
        height: '32px',
        minWidth: '32px',
        padding: '0',
        border: 'none',
        borderRadius: '50%',
        background: 'transparent',
        color: 'inherit',
        cursor: 'pointer',
        opacity: '0.85',
        transition: 'background 0.15s, opacity 0.15s'
      });

      expandBtn.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="15 3 21 3 21 9"></polyline>
          <polyline points="9 21 3 21 3 15"></polyline>
          <line x1="21" y1="3" x2="14" y2="10"></line>
          <line x1="3" y1="21" x2="10" y2="14"></line>
        </svg>
      `;

      expandBtn.addEventListener('mouseenter', (e) => {
        e.stopPropagation();
        expandBtn.style.background = 'rgba(128, 128, 128, 0.18)';
        expandBtn.style.opacity = '1';
      });
      expandBtn.addEventListener('mouseleave', (e) => {
        e.stopPropagation();
        expandBtn.style.background = 'transparent';
        expandBtn.style.opacity = '0.85';
      });

      expandBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const codeEl = codeContainer.querySelector('code') || codeContainer.querySelector('pre');
        const langEl = codeContainer.querySelector('.code-block-decoration span, [class*="language"]');
        const langLabel = langEl ? langEl.textContent.trim() : '';

        const highlightedHtml = codeEl ? cloneHighlightedHtml(codeEl) : '';
        const rawText = codeEl ? codeEl.textContent : '';

        openWidePreview(highlightedHtml, rawText, langLabel);
      });

      // 버튼 그룹의 맨 앞(다운로드 버튼 왼쪽)에 1행으로 배치
      actionBar.insertBefore(expandBtn, actionBar.firstElementChild);
    });
  }

  const observer = new MutationObserver(() => {
    injectButtons();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });

  injectButtons();
})();