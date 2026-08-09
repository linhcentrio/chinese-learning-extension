/**
 * TrungMeister — Side Panel Script
 * =====================================
 * Handles tab switching, translation input, TTS/STT controls,
 * and communication with background + content scripts.
 */

(function () {
    'use strict';

    const LOG = '[TrungMeister-SP]';
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    // ========================================================================
    // USER HEADER
    // ========================================================================

    (function loadUserHeader() {
        chrome.runtime.sendMessage({ type: 'DM_GET_USER' }, (resp) => {
            if (chrome.runtime.lastError) return;
            if (resp?.user) {
                const h = $('.header-left');
                if (h) {
                    const avatar = resp.user.avatar ? `<img src="${resp.user.avatar}" style="width:22px;height:22px;border-radius:50%">` : '🇹🇼';
                    h.innerHTML = `<span class="header-logo">${avatar}</span><div><h1 class="header-title" style="font-size:13px;margin:0">${resp.user.name || 'TrungMeister'}</h1><span style="font-size:10px;color:#64748b">${resp.user.cefrLevel || 'A1'} • ${resp.user.streak || 0}🔥</span></div>`;
                }
            }
        });
    })();

    $('#btn-settings')?.addEventListener('click', () => {
        chrome.tabs.create({ url: chrome.runtime.getURL('dashboard/dashboard.html#settings') });
    });

    // ========================================================================
    // TAB SWITCHING
    // ========================================================================

    $$('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            // Deactivate all
            $$('.tab-btn').forEach(b => b.classList.remove('active'));
            $$('.tab-pane').forEach(p => p.classList.remove('active'));

            // Activate selected
            btn.classList.add('active');
            const tabId = btn.dataset.tab;
            $(`#pane-${tabId}`).classList.add('active');
        });
    });

    // ========================================================================
    // TRANSLATE TAB
    // ========================================================================

    const inputText = $('#input-text');
    const btnTranslate = $('#btn-translate');
    const btnPaste = $('#btn-paste');

    btnPaste.addEventListener('click', async () => {
        try {
            const text = await navigator.clipboard.readText();
            inputText.value = text;
        } catch (e) {
            console.warn(LOG, 'Clipboard error:', e);
        }
    });

    btnTranslate.addEventListener('click', () => {
        const text = inputText.value.trim();
        if (!text) return;
        analyzeText(text);
    });

    function analyzeText(text) {
        // 1. Phonetic analysis (local, instant)
        showPhoneticResult(text);

        // 2. Word breakdown (local, instant)
        showWordBreakdown(text);

        // 3. Translation via Gemini (async, Phase 2)
        showTranslation(text);
    }

    function showPhoneticResult(text) {
        if (!window.PhoneticMapper && !self.PhoneticMapper) {
            // Load PhoneticMapper dynamically if not available
            // In side panel context, PhoneticMapper may need to be imported
        }

        const section = $('#section-phonetic');
        const result = $('#result-phonetic');

        // Simple phonetic display
        // Note: PhoneticMapper isn't directly available in side panel context
        // We'll request phonetics from background or use embedded logic
        section.classList.remove('hidden');

        result.innerHTML = `
            <div class="original-line">🇹🇼 ${escapeHtml(text)}</div>
            <div class="phonetic-line" id="phonetic-output">Đang xử lý...</div>
        `;

        // Request phonetic conversion from background
        sendMessage({ type: 'GET_PHONETIC', text: text }, (response) => {
            if (response?.phonetic) {
                $('#phonetic-output').textContent = `🇻🇳 ${response.phonetic}`;
            } else {
                // Fallback: basic inline conversion
                $('#phonetic-output').textContent = `(Cần PhoneticMapper)`;
            }
        });
    }

    function showWordBreakdown(text) {
        const section = $('#section-words');
        const container = $('#result-words');

        const words = text.split(/\s+/).filter(w => w.length > 1);
        if (words.length === 0) return;

        section.classList.remove('hidden');
        container.innerHTML = words.map(word => `
            <div class="word-item" data-word="${escapeHtml(word)}">
                <span class="word-de">${escapeHtml(word)}</span>
                <span class="word-phonetic">...</span>
                <span class="word-vi">đang tra...</span>
                <span class="word-speak" title="Nghe">🔊</span>
            </div>
        `).join('');

        // Add click handlers
        container.querySelectorAll('.word-item').forEach(item => {
            const word = item.dataset.word;

            item.querySelector('.word-speak').addEventListener('click', (e) => {
                e.stopPropagation();
                speakWord(word);
            });

            item.addEventListener('click', () => {
                showVocabDetail(word);
            });
        });

        // Batch fetch word meanings via Codex
        fetchWordMeanings(words);
    }

    function fetchWordMeanings(words) {
        const prompt = `Dịch từng từ tiếng Trung sau sang tiếng Việt. Mỗi dòng format: TỪ = NGHĨA\n\n${words.join('\n')}`;
        sendMessage({
            type: 'GEMINI_CHAT',
            data: { prompt, purpose: 'hover-word' }
        }, (resp) => {
            if (!resp?.success || !resp?.response) return;
            const lines = resp.response.split('\n');
            for (const line of lines) {
                const match = line.match(/^(.+?)\s*[=:\–\—]\s*(.+)$/i);
                if (match) {
                    const w = match[1].trim();
                    const meaning = match[2].trim();
                    // Try exact match then case-insensitive
                    const el = document.querySelector(`.word-item[data-word="${w}"] .word-vi`) ||
                               document.querySelector(`.word-item[data-word="${w.charAt(0).toUpperCase() + w.slice(1)}"] .word-vi`);
                    if (el) el.textContent = meaning;
                }
            }
        });
    }

    function showTranslation(text) {
        const section = $('#section-translation');
        const result = $('#result-translation');

        section.classList.remove('hidden');
        result.innerHTML = `
            <div class="loading-indicator">
                <div class="spinner"></div>
                <span>Đang dịch qua Gemini AI...</span>
            </div>
        `;

        // Request translation from Gemini (via background)
        sendMessage({
            type: 'GEMINI_CHAT',
            data: {
                prompt: `Dịch câu tiếng Trung sau sang tiếng Việt. Chỉ trả về bản dịch, không giải thích thêm:\n\n"${text}"`,
                purpose: 'translate'
            }
        }, (response) => {
            if (response?.success && response.response) {
                result.innerHTML = `<div style="color:#e2e8f0;line-height:1.6">${escapeHtml(response.response)}</div>`;
            } else {
                result.innerHTML = `
                    <div style="color:#64748b;font-size:13px">
                        ⚠️ Gemini AI chưa được kết nối.<br>
                        <small>Mở tab gemini.google.com và đăng nhập, hoặc cấu hình OAuth trong cài đặt.</small>
                    </div>
                `;
            }
        });
    }

    // ========================================================================
    // GRAMMAR TAB
    // ========================================================================

    const grammarInput = $('#grammar-input');
    const btnGrammar = $('#btn-grammar');

    btnGrammar?.addEventListener('click', () => {
        const text = grammarInput?.value?.trim() || inputText?.value?.trim();
        if (!text) return;
        analyzeGrammar(text);
    });

    function analyzeGrammar(text) {
        const emptyState = $('#grammar-empty');
        const resultDiv = $('#grammar-result');

        if (emptyState) emptyState.classList.add('hidden');
        resultDiv.classList.remove('hidden');
        resultDiv.innerHTML = `<div class="loading-indicator"><div class="spinner"></div><span>Đang phân tích ngữ pháp qua AI...</span></div>`;

        sendMessage({
            type: 'GEMINI_CHAT',
            data: {
                prompt: `Phân tích ngữ pháp tiếng Trung (5 lớp) cho câu sau. Trả lời bằng tiếng Việt.\n\nCâu: "${text}"\n\nPhân tích theo 5 lớp:\n1. **Cấu trúc câu**: Loại câu, thứ tự từ (SVO/SOV), chủ-vị\n2. **Từ vựng**: Loại từ, lượng từ, bộ thủ\n3. **Ngữ pháp**: 把字句, 被動, 補語, 了/過/著\n4. **Ngữ cảnh**: Mức độ trang trọng\n5. **Luyện tập**: 2 câu tương tự`,
                purpose: 'grammar'
            }
        }, (resp) => {
            if (resp?.success && resp?.response) {
                resultDiv.innerHTML = `<div style="line-height:1.7;color:#e2e8f0">${formatResponse(resp.response)}</div>`;
            } else {
                resultDiv.innerHTML = `<div style="color:#f59e0b">⚠️ ${resp?.error || 'Chưa kết nối AI'}</div>`;
            }
        });
    }

    // ========================================================================
    // VOCABULARY TAB
    // ========================================================================

    function showVocabDetail(word) {
        // Switch to vocab tab
        $$('.tab-btn').forEach(b => b.classList.remove('active'));
        $$('.tab-pane').forEach(p => p.classList.remove('active'));
        $('[data-tab="vocab"]').classList.add('active');
        $('#pane-vocab').classList.add('active');

        // Show detail
        $('#pane-vocab .empty-state')?.classList.add('hidden');
        $('#vocab-detail').classList.remove('hidden');

        $('#vocab-word').textContent = word;
        $('#vocab-phonetic').textContent = '...'; // Will be filled
        $('#vocab-meaning').textContent = 'Đang tải nghĩa từ Gemini AI...';

        // Request meaning from Gemini
        sendMessage({
            type: 'GEMINI_CHAT',
            data: {
                prompt: `Giải thích từ tiếng Trung "${word}" cho người Việt học tiếng Trung. Bao gồm: loại từ (danh từ/động từ/...), nghĩa tiếng Việt, 2 câu ví dụ. Trả lời ngắn gọn.`,
                purpose: 'vocab'
            }
        }, (response) => {
            if (response?.success && response.response) {
                $('#vocab-meaning').innerHTML = formatResponse(response.response);
            } else {
                $('#vocab-meaning').textContent = '(Chưa kết nối AI — xem hướng dẫn trong cài đặt)';
            }
        });
    }

    // Vocab action buttons
    $('#btn-speak-word')?.addEventListener('click', () => {
        const word = $('#vocab-word').textContent;
        if (word) speakWord(word);
    });

    $('#btn-save-word')?.addEventListener('click', () => {
        const word = $('#vocab-word').textContent;
        if (word) {
            sendMessage({ type: 'SAVE_FLASHCARD', data: { word, context: '' } });
            $('#btn-save-word').textContent = '✅ Đã lưu!';
            setTimeout(() => { $('#btn-save-word').textContent = '📝 Lưu flashcard'; }, 2000);
        }
    });

    // ========================================================================
    // LISTEN TAB (TTS)
    // ========================================================================

    const speedSlider = $('#speed-slider');
    const speedValue = $('#speed-value');

    speedSlider?.addEventListener('input', () => {
        speedValue.textContent = `${parseFloat(speedSlider.value).toFixed(1)}x`;
    });

    function speakWord(text, rate) {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'zh-TW';
        utterance.rate = rate || parseFloat(speedSlider?.value || 1.0);
        utterance.pitch = 1.0;
        speechSynthesis.speak(utterance);
    }

    $('#btn-listen-word')?.addEventListener('click', () => {
        const word = inputText.value.trim() || $('#vocab-word')?.textContent || '';
        if (word) speakWord(word);
    });

    $('#btn-listen-sentence')?.addEventListener('click', () => {
        const text = inputText.value.trim();
        if (text) speakWord(text);
    });

    $('#btn-listen-paragraph')?.addEventListener('click', () => {
        // Ask content script for selected text or paragraph
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) {
                chrome.tabs.sendMessage(tabs[0].id, { type: 'GET_SELECTED_TEXT' }, (resp) => {
                    if (resp?.text) speakWord(resp.text);
                });
            }
        });
    });

    // ========================================================================
    // SPEAK TAB (Enhanced STT with ai-pronunciation-trainer features)
    // ========================================================================

    const btnRecord = $('#btn-record');
    let sttRecognition = null;
    let isRecording = false;
    let currentTargetText = '';  // The text user is trying to pronounce

    // Use the enhanced STTEngine if available, otherwise fallback
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        sttRecognition = new SpeechRecognition();
        sttRecognition.lang = 'zh-TW';
        sttRecognition.interimResults = true;
        sttRecognition.maxAlternatives = 5;

        if (btnRecord) btnRecord.disabled = false;

        sttRecognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            const confidence = event.results[0][0].confidence;

            // Show interim results
            if (!event.results[0].isFinal) {
                const interimDiv = $('#speak-interim');
                if (interimDiv) {
                    interimDiv.classList.remove('hidden');
                    interimDiv.textContent = `🎧 "${transcript}"`;
                }
            }

            if (event.results[0].isFinal) {
                const interimDiv = $('#speak-interim');
                if (interimDiv) interimDiv.classList.add('hidden');
                showEnhancedSpeakResult(transcript, confidence);
            }
        };

        sttRecognition.onend = () => {
            isRecording = false;
            if (btnRecord) {
                btnRecord.classList.remove('recording');
                btnRecord.querySelector('.record-text').textContent = 'Giữ để ghi âm';
            }
        };

        sttRecognition.onerror = (event) => {
            console.error(LOG, 'STT error:', event.error);
            isRecording = false;
        };
    }

    btnRecord?.addEventListener('mousedown', () => {
        if (!sttRecognition) return;
        isRecording = true;
        btnRecord.classList.add('recording');
        btnRecord.querySelector('.record-text').textContent = 'Đang ghi âm...';

        // Get target text
        currentTargetText = $('#speak-target-input')?.value?.trim()
            || inputText?.value?.trim()
            || '';

        sttRecognition.start();
    });

    btnRecord?.addEventListener('mouseup', () => {
        if (sttRecognition && isRecording) {
            sttRecognition.stop();
        }
    });

    /**
     * Enhanced result display with per-letter coloring, IPA, and categories
     */
    function showEnhancedSpeakResult(transcript, confidence) {
        const resultDiv = $('#speak-result');
        const accuracyFill = $('#accuracy-fill');
        const accuracyText = $('#accuracy-text');
        const feedbackDiv = $('#speak-feedback');

        resultDiv.classList.remove('hidden');

        // If we have a target text and STTEngine, use enhanced analysis
        if (currentTargetText && window.STTEngine && window.STTEngine.analyzePronounciation) {
            const analysis = STTEngine.analyzePronounciation(currentTargetText, transcript);

            // Accuracy bar
            const percent = analysis.overallAccuracy;
            accuracyFill.style.width = `${percent}%`;

            const gradients = {
                GOOD: 'linear-gradient(90deg, #10b981, #34d399)',
                OKAY: 'linear-gradient(90deg, #f59e0b, #fbbf24)',
                BAD: 'linear-gradient(90deg, #ef4444, #f87171)'
            };
            accuracyFill.style.background = gradients[analysis.overallCategory];
            accuracyText.style.color = analysis.overallCategoryColor;
            accuracyText.textContent = `${analysis.overallCategoryLabel} — ${percent}% chính xác`;

            // Color-coded HTML (Feature #1: per-letter green/red)
            feedbackDiv.innerHTML = `
                <div style="margin-bottom:12px">
                    <div style="font-size:11px;color:#64748b;margin-bottom:6px">📝 Phân tích từng chữ cái (xanh=đúng, đỏ=sai):</div>
                    <div style="font-size:18px;line-height:1.8;letter-spacing:0.5px" id="colored-words-container">
                        ${analysis.coloredHTML}
                    </div>
                </div>
                <div style="margin-bottom:12px">
                    <div style="font-size:11px;color:#64748b;margin-bottom:6px">🔤 IPA so sánh:</div>
                    ${analysis.words.map(w => `
                        <div style="display:flex;gap:8px;margin-bottom:4px;font-size:12px;align-items:center">
                            <span style="color:${w.categoryColor};font-weight:700;min-width:20px">${w.category === 'GOOD' ? '🟢' : w.category === 'OKAY' ? '🟡' : '🔴'}</span>
                            <span style="color:#94a3b8;min-width:100px">${escapeHtml(w.targetWord)}</span>
                            <span style="color:#64748b">/${w.targetIPA}/</span>
                            <span style="color:#475569">→</span>
                            <span style="color:${w.categoryColor}">/${w.spokenIPA}/</span>
                            <span style="color:${w.categoryColor};font-weight:600">${w.ipaAccuracy}%</span>
                        </div>
                    `).join('')}
                </div>
                <div style="margin-bottom:12px">
                    <div style="font-size:11px;color:#64748b;margin-bottom:6px">💡 Góp ý phát âm:</div>
                    ${analysis.feedbackTips.map(tip => `
                        <div style="font-size:13px;line-height:1.6;color:#cbd5e1;margin-bottom:4px">${tip}</div>
                    `).join('')}
                </div>
                <div style="display:flex;gap:8px;margin-top:12px">
                    <button class="action-btn" id="btn-replay-native" style="font-size:12px;padding:6px 12px">
                        🔊 Nghe mẫu
                    </button>
                    <button class="action-btn" id="btn-replay-recording" style="font-size:12px;padding:6px 12px" ${!STTEngine.hasRecording() ? 'disabled' : ''}>
                        🎧 Nghe lại ghi âm
                    </button>
                </div>
            `;

            // Replay buttons
            $('#btn-replay-native')?.addEventListener('click', () => {
                speakWord(currentTargetText, 0.8);
            });
            $('#btn-replay-recording')?.addEventListener('click', () => {
                if (STTEngine.hasRecording()) STTEngine.replayRecording();
            });

            // Word-click replay (Feature #4)
            document.querySelectorAll('.dm-pronunciation-word').forEach(wordEl => {
                wordEl.addEventListener('click', () => {
                    const idx = parseInt(wordEl.dataset.wordIndex);
                    const totalWords = analysis.words.length;
                    // Play native pronunciation of this word
                    speakWord(analysis.words[idx].targetWord, 0.8);
                    // Then replay recording segment
                    if (STTEngine.hasRecording()) {
                        setTimeout(() => STTEngine.replayWord(idx, totalWords), 1200);
                    }
                });
            });

        } else {
            // Fallback: basic confidence display (no target text)
            const percent = Math.round(confidence * 100);
            accuracyFill.style.width = `${percent}%`;

            if (percent >= 80) {
                accuracyFill.style.background = 'linear-gradient(90deg, #10b981, #34d399)';
                accuracyText.style.color = '#10b981';
                accuracyText.textContent = `🎉 Xuất sắc! ${percent}% chính xác`;
            } else if (percent >= 60) {
                accuracyFill.style.background = 'linear-gradient(90deg, #f59e0b, #fbbf24)';
                accuracyText.style.color = '#f59e0b';
                accuracyText.textContent = `👍 Khá tốt! ${percent}% chính xác`;
            } else {
                accuracyFill.style.background = 'linear-gradient(90deg, #ef4444, #f87171)';
                accuracyText.style.color = '#ef4444';
                accuracyText.textContent = `💪 Cần luyện thêm! ${percent}% chính xác`;
            }

            feedbackDiv.innerHTML = `<p><strong>Bạn nói:</strong> ${escapeHtml(transcript)}</p>`;
        }
    }

    // ========================================================================
    // MESSAGE LISTENER (from background / content scripts)
    // ========================================================================

    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        switch (message.type) {
            case 'WORD_SELECTED':
                if (message.data?.word) {
                    inputText.value = message.data.word;
                    analyzeText(message.data.word);
                }
                break;

            case 'TEXT_SELECTED':
                if (message.data?.text) {
                    inputText.value = message.data.text;
                    analyzeText(message.data.text);
                }
                break;

            case 'SPEAK_COMPLETE':
                // TTS finished
                break;
        }
    });

    // Check for pending side panel action
    chrome.storage.session?.get(['sidePanelAction'], (data) => {
        if (data?.sidePanelAction) {
            const action = data.sidePanelAction;
            if (action.text) {
                inputText.value = action.text;
                analyzeText(action.text);
            }
            if (action.action === 'practice') {
                // Switch to speak tab
                $('[data-tab="speak"]')?.click();
                $('#speak-target').innerHTML = `
                    <div style="font-size:20px;font-weight:700;color:#e2e8f0;margin-bottom:4px">${escapeHtml(action.text)}</div>
                    <div style="font-size:13px;color:#64748b">Bấm giữ nút ghi âm để luyện phát âm</div>
                `;
            }
            // Clear action
            chrome.storage.session.set({ sidePanelAction: null });
        }
    });

    // ========================================================================
    // UTILITIES
    // ========================================================================

    function sendMessage(message, callback) {
        try {
            chrome.runtime.sendMessage(message, (response) => {
                if (chrome.runtime.lastError) {
                    console.warn(LOG, chrome.runtime.lastError.message);
                    if (callback) callback(null);
                    return;
                }
                if (callback) callback(response);
            });
        } catch (e) {
            if (callback) callback(null);
        }
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function formatResponse(text) {
        return text
            .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
            .replace(/\n/g, '<br>')
            .replace(/- /g, '• ');
    }

    console.log(LOG, '✅ Side Panel ready');
})();
