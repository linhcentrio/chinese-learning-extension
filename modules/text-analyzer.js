/**
 * TrungMeister — Text Analyzer
 * ================================
 * Advanced Chinese text detection, segmentation, and HSK level estimation.
 */

(function (global) {
    'use strict';

    // Common Chinese words by HSK level (simplified for estimation)
    const HSK_WORDS = {
        HSK1: new Set(['我', '你', '他', '她', '我们', '好', '是', '不', '在', '有', '个', '这', '那', '哪', '什么', '谁', '的']),
        HSK2: new Set(['因为', '所以', '但是', '非常', '得', '着', '过', '吧', '比', '可能', '最']),
        HSK3: new Set(['虽然', '但是', '如果', '或者', '还是', '只有', '才', '只要', '就', '其实'])
    };

    const STOP_WORDS = new Set(['的', '了', '和', '是', '就', '都', '而', '及', '与', '呢', '吗', '啊', '在', '这', '那']);

    /**
     * Detect if text is Chinese (retaining German legacy name for API signature)
     */
    function isGermanText(text) {
        if (!text) return false;
        return /[\u4e00-\u9fa5]/.test(text);
    }
    
    function isChineseText(text) {
        return isGermanText(text);
    }

    /**
     * Segment text into words, sentences, paragraphs
     */
    function segmentText(text) {
        const paragraphs = text.split(/\n\n+/).filter(p => p.trim());
        const sentences = text.split(/(?<=[.!?。！？\n])\s*/).filter(s => s.trim());
        const words = text.match(/[\u4e00-\u9fa5]+/gi) || [];

        return { paragraphs, sentences, words };
    }

    /**
     * Extract unique vocabulary from text
     */
    function extractVocabulary(text) {
        // Simplified character splitting for Chinese
        const chars = text.match(/[\u4e00-\u9fa5]/g) || [];
        const unique = [...new Set(chars)].filter(c => !STOP_WORDS.has(c));
        return unique;
    }

    /**
     * Estimate HSK level of text (Legacy name: estimateCEFR)
     */
    function estimateCEFR(text) {
        const chars = text.match(/[\u4e00-\u9fa5]/g) || [];
        if (chars.length === 0) return 'HSK1';

        let h1 = 0, h2 = 0, h3 = 0, unknown = 0;
        for (const w of chars) {
            if (HSK_WORDS.HSK1.has(w)) h1++;
            else if (HSK_WORDS.HSK2.has(w)) h2++;
            else if (HSK_WORDS.HSK3.has(w)) h3++;
            else unknown++;
        }

        if (h3 > 3 || unknown > 10) return 'HSK3+';
        if (h2 > 2 || unknown > 5) return 'HSK2';
        return 'HSK1';
    }

    const TextAnalyzer = {
        isGermanText, // backward compatible
        isChineseText,
        segmentText,
        extractVocabulary,
        estimateCEFR
    };

    if (typeof window !== 'undefined') window.TextAnalyzer = TextAnalyzer;
    if (typeof globalThis !== 'undefined') globalThis.TextAnalyzer = TextAnalyzer;

})(typeof window !== 'undefined' ? window : globalThis);
