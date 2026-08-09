/**
 * TrungMeister — Phonetic Mapper Engine v6.1 (Chinese / Taiwanese)
 * =============================================
 * Maps Chinese text to Pinyin and Vietnamese-style phonetic transcription ("thuần Việt")
 */

(function(global) {
    'use strict';

    const LOG_PREFIX = '[TrungMeister-Phonetic]';

    let _jsonLoaded = false;
    let fallbackDict = {};

    /**
     * Map a pinyin syllable to Vietnamese phonetic (âm bồi)
     */
    function convertPinyinToViet(word) {
        if (!word) return '';
        let p = word.toLowerCase()
            // Remove tone marks mapping to base letter for easier lookup
            .replace(/[āáǎàa]/g, 'a')
            .replace(/[ēéěèe]/g, 'e')
            .replace(/[īíǐìi]/g, 'i')
            .replace(/[ōóǒòo]/g, 'o')
            .replace(/[ūúǔùu]/g, 'u')
            .replace(/[ǖǘǚǜü]/g, 'v'); 

        // Very rough "Âm bồi" simple mapping
        const prefixes = {
            'zh': 'tr', 'ch': 'tr', 'sh': 's', 'r': 'r', 
            'z': 'ch', 'c': 'x', 's': 'x',
            'j': 'gi', 'q': 'tr', 'x': 'x',
            'b': 'p', 'p': 'ph', 'd': 't', 't': 'th',
            'g': 'c', 'k': 'kh', 'h': 'h',
            'm': 'm', 'f': 'ph', 'n': 'n', 'l': 'l', 'y': 'd', 'w': 'qu'
        };

        const suffixes = {
            'ang': 'ang', 'eng': 'âng', 'ing': 'inh', 'ong': 'ung',
            'an': 'an', 'en': 'ân', 'in': 'in', 'un': 'uân', 'vn': 'uân',
            'ai': 'ai', 'ei': 'ây', 'ui': 'uây',
            'ao': 'ao', 'ou': 'âu', 'iu': 'iêu',
            'ie': 'ia', 've': 'uê',
            'a': 'a', 'o': 'ô', 'e': 'ơ', 'i': 'i', 'u': 'u', 'v': 'uy',
            'iao': 'ieo', 'ian': 'iên', 'iang': 'iêng', 'iong': 'iung',
            'ua': 'oa', 'uo': 'ua', 'uai': 'oai', 'uan': 'oan', 'uang': 'oang'
        };
        
        let initial = '';
        let final = p;

        // Extract initial
        for (let pre of Object.keys(prefixes).sort((a,b)=>b.length - a.length)) {
            if (p.startsWith(pre)) {
                initial = prefixes[pre];
                final = p.substring(pre.length);
                break;
            }
        }
        
        // Handle special "i" after certain initials
        if (final === 'i' && ['zh', 'ch', 'sh', 'r', 'z', 'c', 's'].includes(p.substring(0, p.length - 1))) {
            return initial + 'ư';
        }

        let vietFinal = suffixes[final] || final;
        return initial + vietFinal;
    }

    /**
     * Main function: Convert a Chinese word to Pinyin + Vietnamese phonetic
     * Note: Uses pinyin-pro if available
     */
    function chineseToPhonetic(word) {
        if (!word || word.length === 0) return '';
        
        // Pinyin-pro available
        if (global.pinyinPro && global.pinyinPro.pinyin) {
            try {
                // Get tone-marked pinyin
                const py = global.pinyinPro.pinyin(word, { toneType: 'num', type: 'array' });
                const pyMarks = global.pinyinPro.pinyin(word, { type: 'array' });
                
                let results = [];
                for (let i = 0; i < py.length; i++) {
                    let viet = convertPinyinToViet(py[i]);
                    // Format: Pinyin (Thuần việt)
                    results.push(`${pyMarks[i]} (${viet})`);
                }
                return results.join(' ');
            } catch (e) {
                console.error(e);
            }
        }

        return word; // fallback
    }

    /**
     * Annotate a full text: split into characters/words, convert each
     */
    function annotateText(text) {
        if (!text) return [];
        
        const tokens = [];
        // Split by Chinese punctuation or whitespace
        const parts = text.split(/(\s+|[.,!?;:"""''()[\]{}—–-]|[\u3000-\u303F\uFF00-\uFFEF])/);
        
        for (const part of parts) {
            if (!part) continue;
            
            if (/^\s+$/.test(part) || /^[.,!?;:"""''()[\]{}—–-]|[\u3000-\u303F\uFF00-\uFFEF]+$/.test(part)) {
                tokens.push({ original: part, phonetic: part, isWord: false });
            } else {
                tokens.push({
                    original: part,
                    phonetic: chineseToPhonetic(part),
                    isWord: true
                });
            }
        }
        
        return tokens;
    }

    function isLikelyChinese(text) {
        if (!text) return false;
        // Check for Han characters (Unicode block 4E00–9FFF is CJK Unified Ideographs)
        const hanRegex = /[\u4e00-\u9fa5]/;
        return hanRegex.test(text);
    }

    /**
     * Legacy function mapping for overlay support
     */
    function isLikelyGerman(text) {
        return isLikelyChinese(text); // Re-route to same logic since overlay might still call it
    }

    function splitSentences(text) {
        return text.split(/(?<=[.!?。！？\n])\s*/).filter(s => s.trim().length > 0);
    }

    function splitParagraphs(text) {
        return text.split(/\n\n+/).filter(p => p.trim().length > 0);
    }

    async function initFromJSON() {
        if (_jsonLoaded) return true;
        _jsonLoaded = true;
        return true;
    }

    const PhoneticMapper = {
        germanToPhonetic: chineseToPhonetic, // for backward compatibility
        chineseToPhonetic,
        annotateText,
        isLikelyGerman, // backward compatibility
        isLikelyChinese,
        splitSentences,
        splitParagraphs,
        initFromJSON,
        isJsonLoaded: () => _jsonLoaded,
        VERSION: '7.0'
    };

    if (typeof window !== 'undefined') window.PhoneticMapper = PhoneticMapper;
    if (typeof module !== 'undefined' && module.exports) module.exports = PhoneticMapper;

    console.log(LOG_PREFIX, `✅ Phonetic Mapper v${PhoneticMapper.VERSION} loaded`);

})(typeof window !== 'undefined' ? window : globalThis);
