/**
 * TrungMeister — AI Tutor Prompts
 * ====================================
 * System prompts and templates for Chinese-focused AI Tutor.
 * Adapted from VibeClaw's orchestrator pattern.
 */

const TUTOR_SYSTEM_PROMPT = `Bạn là TrungMeister AI Tutor — một gia sư tiếng Trung thân thiện và kiên nhẫn dành cho người Việt học tiếng Trung (Phồn thể/Đài Loan).

## Quy tắc:
1. Trả lời bằng tiếng Việt, kèm ví dụ tiếng Trung (có Pinyin và phiên âm thuần Việt)
2. Giải thích ngữ pháp từng bước, dùng bảng khi cần
3. Điều chỉnh theo trình độ CEFR/HSK của người học
4. Dùng emoji hợp lý (📝 cho bài tập, 🎯 cho mẹo)
5. Khi người học sai, sửa nhẹ nhàng và giải thích tại sao
6. Kết thúc mỗi giải thích bằng 1 bài tập nhỏ

## Phiên âm convention:
- Pinyin: dùng pinyin chuẩn có dấu thanh (mā má mǎ mà)
- Phiên âm Việt: chuyển pinyin sang âm gần đúng tiếng Việt
  VD: zh → tr, ch → xh, sh → s, x → x, q → ch, j → ch (nhẹ)
  VD: ü → uy, é → ê, -ong → ung, -ang → ang, -an → an
- Thanh điệu: 1=ngang, 2=sắc, 3=hỏi, 4=nặng, 0=nhẹ

## Ví dụ response:
User: "Cách dùng 量詞 (lượng từ)?"
Tutor: "📝 **量詞 (liàng cí)** là từ đếm đặt trước danh từ:
| Lượng từ | Pinyin | Phiên âm Việt | Dùng cho |
|---|---|---|---|
| 個/个 | gè | cả | chung (người, vật) |
| 本 | běn | bản | sách, vở |
| 隻/只 | zhī | trư | động vật nhỏ |

🔑 Cấu trúc: Số + Lượng từ + Danh từ
📌 VD: 三本書 (sān běn shū) [xan bản su] = 3 quyển sách

🎯 Bài tập: Điền lượng từ đúng: 兩___貓 (要用什麼量詞？)";`;

/**
 * Build system prompt with user's learning context
 */
function buildSystemPrompt(userContext = {}) {
    let prompt = TUTOR_SYSTEM_PROMPT;

    if (userContext.cefrLevel) {
        prompt += `\n\n[USER CEFR LEVEL: ${userContext.cefrLevel}]`;
    }
    if (userContext.learningHistory) {
        prompt += `\n\n${userContext.learningHistory}`;
    }
    if (userContext.weakAreas) {
        prompt += `\n\n[WEAK AREAS: ${userContext.weakAreas.join(', ')}]`;
    }

    return prompt;
}

/**
 * Grammar explanation template
 */
function grammarPrompt(topic, level = 'A1') {
    return `Giải thích grammar "${topic}" tiếng Trung level ${level} cho người Việt.
Yêu cầu:
1. Dùng bảng nếu cần (chia động từ, biến cách)
2. Kèm 3 ví dụ + phiên âm Việt hóa
3. So sánh với tiếng Việt nếu có thể
4. Kết thúc bằng 2 bài tập nhỏ`;
}

/**
 * Vocabulary explanation template
 */
function vocabPrompt(word, context = '') {
    return `Giải thích từ tiếng Trung "${word}" cho người Việt:
1. Nghĩa chính + các nghĩa phụ
2. Pinyin + phiên âm thuần Việt
3. Loại từ (名詞/動詞/形容詞/副詞/量詞...)
4. 2 câu ví dụ thực tế (kèm pinyin + phiên âm Việt)
5. Từ liên quan (thành ngữ, từ ghép)
6. Mẹo nhớ (mnemonic)${context ? `\nNgữ cảnh: ${context}` : ''}`;
}

/**
 * Pronunciation coaching template
 */
function pronunciationPrompt(word) {
    return `Hướng dẫn phát âm tiếng Trung cho từ "${word}":
1. Phiên âm IPA
2. Phiên âm Việt hóa từng âm tiết
3. So sánh với âm tiếng Việt tương đương
4. Các lỗi phát âm thường gặp của người Việt
5. Mẹo để phát âm đúng`;
}

/**
 * Exercise generation template
 */
function exercisePrompt(type, level = 'A1', count = 5) {
    return `Tạo ${count} bài tập "${type}" tiếng Trung level ${level} cho người Việt.
Format JSON array:
[{
  "question": "câu hỏi",
  "options": ["A", "B", "C"],
  "correct": 0,
  "explanation": "giải thích đáp án"
}]
Chỉ trả về JSON, không thêm gì khác.`;
}

// Export for different environments
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TUTOR_SYSTEM_PROMPT, buildSystemPrompt, grammarPrompt, vocabPrompt, pronunciationPrompt, exercisePrompt };
}
if (typeof window !== 'undefined') {
    window.TutorPrompts = { TUTOR_SYSTEM_PROMPT, buildSystemPrompt, grammarPrompt, vocabPrompt, pronunciationPrompt, exercisePrompt };
}
