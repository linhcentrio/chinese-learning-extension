/**
 * TrungMeister — Gemini API Manager
 * ======================================
 * Unified interface for Gemini AI with automatic fallback:
 *   CDP (primary) → OAuth (secondary) → Error
 * 
 * High-level API for Chinese learning features:
 *   - translate(text)
 *   - analyzeGrammar(text)
 *   - explainWord(word)
 *   - generateSentences(word)
 *   - generateImage(word)  [future]
 */

const MGR_LOG = '[TrungMeister-API]';

// ============================================================================
// API MANAGER
// ============================================================================

const GeminiManager = {
    mode: 'auto', // 'cdp', 'oauth', 'auto'
    initialized: false,

    async init() {
        if (this.initialized) return;

        console.log(MGR_LOG, '🚀 Initializing Gemini Manager...');

        // Load persisted sessions
        if (globalThis.GeminiCDP) await globalThis.GeminiCDP.loadSession();
        if (globalThis.GeminiOAuth) await globalThis.GeminiOAuth.loadToken();

        // Load preferred mode
        try {
            const settings = await chrome.storage.local.get('apiMode');
            this.mode = settings.apiMode || 'auto';
        } catch (e) { }

        this.initialized = true;
        console.log(MGR_LOG, `✅ Initialized (mode: ${this.mode})`);
    },

    // ====================================================================
    // CORE CHAT — with fallback
    // ====================================================================

    async chat(prompt, options = {}) {
        await this.init();

        const tryOrder = this.mode === 'cdp' ? ['cdp']
            : this.mode === 'oauth' ? ['oauth']
                : ['cdp', 'oauth']; // auto

        for (const method of tryOrder) {
            try {
                let result;
                if (method === 'cdp' && globalThis.GeminiCDP) {
                    result = await globalThis.GeminiCDP.chat(prompt);
                } else if (method === 'oauth' && globalThis.GeminiOAuth) {
                    result = await globalThis.GeminiOAuth.chat(prompt, options);
                } else {
                    continue;
                }

                if (result?.success) return result;
                console.warn(MGR_LOG, `${method} failed:`, result?.error);
            } catch (e) {
                console.warn(MGR_LOG, `${method} error:`, e.message);
            }
        }

        return { success: false, error: 'All API methods failed. Open gemini.google.com or authenticate OAuth.' };
    },

    // ====================================================================
    // HIGH-LEVEL LEARNING FUNCTIONS
    // ====================================================================

    async translate(text, targetLang = 'vi') {
        const prompt = `Dịch đoạn text tiếng Trung (Phồn thể Đài Loan) sau sang tiếng Việt. Chỉ trả về bản dịch tự nhiên, không giải thích:\n\n"${text}"`;
        return this.chat(prompt);
    },

    async analyzeGrammar(text) {
        const prompt = `Phân tích ngữ pháp tiếng Trung cho câu sau. Trả lời bằng tiếng Việt.

Câu: "${text}"

Phân tích theo 5 lớp:
1. **Cấu trúc câu**: Loại câu (SVO...), chủ đề - bình luận.
2. **Từ vựng**: Phồn thể kèm Bính âm (Pinyin) + Phiên âm thuần Việt, lượng từ đi kèm (nếu có).
3. **Ngữ pháp**: Cách dùng trợ từ (的, 了, 过), phó từ...
4. **Ngữ cảnh**: Mức độ trang trọng, văn nói hay văn viết Đài Loan.
5. **Luyện tập**: Đề xuất 2 câu tương tự để luyện tập kèm Pinyin.

Format rõ ràng với heading.`;
        return this.chat(prompt);
    },

    async explainWord(word, context = '') {
        const contextPart = context ? `\nNgữ cảnh: "${context}"` : '';
        const prompt = `Giải thích từ tiếng Trung "${word}" cho người Việt trình độ HSK1-HSK3.${contextPart}

Trả lời bằng tiếng Việt, bao gồm chính xác các mục sau:
1. **Chữ Phồn thể & Giản thể** (nếu khác nhau)
2. **Phát âm**: Bính âm (Pinyin) và Phiên âm thuần Việt (âm bồi)
3. **Từ loại** (Danh từ, Động từ, Tính từ, Lượng từ...)
4. **Nghĩa** tiếng Việt
5. **Ví dụ**: 2 câu ví dụ thực tế (Tiếng Trung Phồn thể + Pinyin + Dịch Việt)
6. **Mẹo nhớ**: Cách nhớ chữ Hán (theo bộ thủ / câu chuyện)`;
        return this.chat(prompt);
    },

    async generateSentences(word, count = 3) {
        const prompt = `Tạo ${count} câu ví dụ tiếng Trung Đài Loan (Phồn thể) dùng từ "${word}", trình độ HSK1-HSK3. Mỗi câu kèm dịch tiếng Việt và Pinyin.
Format: câu Trung | Pinyin | Dịch Việt (mỗi dòng 1 câu)`;
        return this.chat(prompt);
    },

    async correctPronunciation(targetText, spokenText) {
        const prompt = `Người học tiếng Trung đang luyện phát âm.
Văn bản gốc: "${targetText}"
Họ phát âm thành: "${spokenText}"

Phân tích:
1. Độ chính xác (%)
2. Những từ/âm (thanh điệu) nào bị sai
3. Mẹo sửa phát âm (bằng tiếng Việt, chú ý quy tắc biến điệu thanh 3 hoặc yībù nếu có)

Trả lời ngắn gọn, thân thiện.`;
        return this.chat(prompt);
    },

    async generateFlashcardData(word) {
        const prompt = `Tạo dữ liệu flashcard cho từ tiếng Trung "${word}". Trả về JSON:
{
  "word": "${word}",
  "pinyin": "bính âm",
  "viet_phonetic": "phiên âm bồi",
  "type": "Danh từ/Động từ/Tính từ/...",
  "meaning_vi": "nghĩa tiếng Việt",
  "hanviet": "Âm Hán Việt",
  "example_zh": "1 câu ví dụ tiếng Trung Phồn thể",
  "example_vi": "dịch câu ví dụ",
  "mnemonic": "mẹo nhớ bộ thủ ngắn gọn"
}
Chỉ trả về định dạng JSON thuần, không bọc trong markdown và không có text giải thích khác.`;
        const result = await this.chat(prompt);
        if (result.success) {
            try {
                // Try to parse JSON from response
                const jsonMatch = result.response.match(/\{[\s\S]*\}/);
                if (jsonMatch) {
                    result.parsed = JSON.parse(jsonMatch[0]);
                }
            } catch (e) { }
        }
        return result;
    },

    // ====================================================================
    // STATUS
    // ====================================================================

    getStatus() {
        return {
            mode: this.mode,
            cdpAvailable: !!globalThis.GeminiCDP,
            cdpConnected: globalThis.GeminiCDP?.hasSession() || false,
            oauthAvailable: !!globalThis.GeminiOAuth,
            oauthConnected: globalThis.GeminiOAuth?.isAuthenticated() || false,
            oauthEmail: globalThis.GeminiOAuth?.getEmail() || null
        };
    },

    async setMode(mode) {
        this.mode = mode;
        await chrome.storage.local.set({ apiMode: mode });
        console.log(MGR_LOG, `Mode changed to: ${mode}`);
    }
};

// Export
if (typeof globalThis !== 'undefined') {
    globalThis.GeminiManager = GeminiManager;
}
