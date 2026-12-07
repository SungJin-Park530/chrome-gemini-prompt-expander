(() => {
  const INJECTED_ATTR = 'data-wide-expander-injected';

  // 1. 확대 모달(Shadow DOM) 생성 및 관리
  function openWidePreview(rawText) {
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
          background: rgba(0, 0, 0, 0.72);
          backdrop-filter: blur(3px);
          z-index: 999999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          box-sizing: border-box;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        }
        .modal {
          width: min(1200px, 92vw);
          height: 85vh;
          background: #1e1f22;
          color: #e3e5e8;
          border: 1px solid #383a40;
          border-radius: 12px;
          display: flex;
          flex-direction: column;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6);
          overflow: hidden;
        }
        .header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px 20px;
          background: #2b2d31;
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
        .editor {
          flex: 1;
          width: 100%;
          box-sizing: border-box;
          background: #1e1f22;
          color: #e3e5e8;
          border: none;
          outline: none;
          resize: none;
          padding: 24px;
          font-family: "JetBrains Mono", "Fira Code", Consolas, "Courier New", monospace;
          font-size: 14px;
          line-height: 1.65;
          white-space: pre-wrap;
          word-break: break-word;
          overflow-y: auto;
        }
        .editor::-webkit-scrollbar {
          width: 10px;
        }
        .editor::-webkit-scrollbar-thumb {
          background: #383a40;
          border-radius: 5px;
        }
      </style>
      <div class="backdrop" id="backdrop">
        <div class="modal" id="modal">
          <div class="header">
            <div class="title">
              <span>프롬프트 와이드 프리뷰</span>
              <span class="badge">직접 수정 가능 · ESC 닫기</span>
            </div>
            <div class="actions">
              <button class="btn-copy" id="copyBtn">전체 복사</button>
              <button class="btn-close" id="closeBtn">닫기</button>
            </div>
          </div>
          <textarea class="editor" id="editor" spellcheck="false"></textarea>
        </div>
      </div>
    `;

    const editor = shadow.getElementById('editor');
    const copyBtn = shadow.getElementById('copyBtn');
    const closeBtn = shadow.getElementById('closeBtn');
    const backdrop = shadow.getElementById('backdrop');

    editor.value = rawText;

    const closeModal = () => {
      document.removeEventListener('keydown', onKeyDown);
      host.remove();
    };

    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeModal();
    };

    copyBtn.addEventListener('click', async () => {
      await navigator.clipboard.writeText(editor.value);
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
    editor.focus();
  }

  // 2. 코드 블록 스티키 헤더에 확대 버튼 주입
  function injectButtons() {
    // 한국어/영어 UI 모두 대응하도록 aria-label 기반 복사 버튼 탐색
    const copyButtons = document.querySelectorAll(
      'button[aria-label*="복사"], button[aria-label*="Copy"], button[mattooltip*="복사"], button[mattooltip*="Copy"]'
    );

    copyButtons.forEach((copyBtn) => {
      const codeContainer = copyBtn.closest('code-block, pre, .code-block');
      if (!codeContainer || codeContainer.hasAttribute(INJECTED_ATTR)) return;

      const buttonGroup = copyBtn.parentElement;
      if (!buttonGroup) return;

      codeContainer.setAttribute(INJECTED_ATTR, 'true');

      const expandBtn = document.createElement('button');
      expandBtn.type = 'button';
      expandBtn.title = '넓은 창으로 보기 (강제 줄바꿈)';
      expandBtn.setAttribute('aria-label', '넓은 창으로 보기');

      // 제미나이 헤더 버튼들과 자연스럽게 어울리는 인라인 스타일
      Object.assign(expandBtn.style, {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '32px',
        height: '32px',
        border: 'none',
        borderRadius: '50%',
        background: 'transparent',
        color: 'inherit',
        cursor: 'pointer',
        marginRight: '4px',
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

      expandBtn.addEventListener('mouseenter', () => {
        expandBtn.style.background = 'rgba(128, 128, 128, 0.18)';
        expandBtn.style.opacity = '1';
      });
      expandBtn.addEventListener('mouseleave', () => {
        expandBtn.style.background = 'transparent';
        expandBtn.style.opacity = '0.85';
      });

      expandBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const codeEl = codeContainer.querySelector('code') || codeContainer.querySelector('pre');
        const text = codeEl ? codeEl.textContent : '';
        openWidePreview(text);
      });

      // 복사 버튼 바로 왼쪽에 배치
      buttonGroup.insertBefore(expandBtn, copyBtn);
    });
  }

  // 3. SPA 동적 렌더링 감지 (스트리밍 응답 대응)
  const observer = new MutationObserver(() => {
    injectButtons();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });

  // 초기 로드 시 실행
  injectButtons();
})();