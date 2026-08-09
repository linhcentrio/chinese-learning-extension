/**
 * TrungMeister — Popup Script
 * ==============================
 * Popup UI logic: status indicators, button handlers, stats display
 */

(function () {
    'use strict';

    const LOG = '[TrungMeister-Popup]';

    // ====== DOM ELEMENTS ======
    const $ = (id) => document.getElementById(id);

    const statusOverlay = $('status-overlay');
    const statusApi = $('status-api');
    const statusPage = $('status-page');
    const dotOverlay = $('dot-overlay');
    const dotApi = $('dot-api');
    const dotPage = $('dot-page');
    const statWords = $('stat-words');
    const statStreak = $('stat-streak');
    const statCards = $('stat-cards');

    // ====== INITIALIZATION ======

    async function init() {
        console.log(LOG, '🚀 Popup opened');

        await updateTabStatus();
        await updateApiStatus();
        await updateStats();

        setupButtonHandlers();
    }

    // ====== STATUS UPDATES ======

    async function updateTabStatus() {
        try {
            const response = await sendMessage({ type: 'GET_TAB_STATUS' });

            if (response?.isChinese) {
                statusPage.textContent = '🇹🇼 Tiếng Trung';
                dotPage.className = 'status-dot active';
            } else if (response?.url) {
                statusPage.textContent = 'Không phải tiếng Trung';
                dotPage.className = 'status-dot warning';
            } else {
                statusPage.textContent = 'Không có tab';
                dotPage.className = 'status-dot';
            }

            if (response?.overlayActive) {
                statusOverlay.textContent = 'Đang bật';
                dotOverlay.className = 'status-dot active';
            } else {
                statusOverlay.textContent = 'Đang tắt';
                dotOverlay.className = 'status-dot';
            }
        } catch (e) {
            statusPage.textContent = 'Lỗi kết nối';
            dotPage.className = 'status-dot error';
        }
    }

    async function updateApiStatus() {
        try {
            const settings = await sendMessage({ type: 'GET_SETTINGS' });
            const mode = settings?.apiMode || 'cdp';

            // Check if API is configured
            if (mode === 'cdp') {
                statusApi.textContent = 'CDP (Gemini Tab)';
                dotApi.className = 'status-dot warning'; // Not yet connected
            } else if (mode === 'oauth') {
                statusApi.textContent = 'OAuth (chính thức)';
                dotApi.className = 'status-dot warning';
            } else {
                statusApi.textContent = 'CDP + OAuth (tự động)';
                dotApi.className = 'status-dot warning';
            }
        } catch (e) {
            statusApi.textContent = 'Chưa kết nối';
            dotApi.className = 'status-dot error';
        }
    }

    async function updateStats() {
        try {
            const data = await chrome.storage.local.get(['flashcards', 'user_progress']);

            const flashcards = data.flashcards || [];
            const progress = data.user_progress || {};
            const wordsLearned = progress.wordsLearned || 0;
            const streak = progress.streak || 0;

            statWords.textContent = wordsLearned;
            statStreak.textContent = streak;
            statCards.textContent = flashcards.length;
        } catch (e) {
            // Keep defaults
        }
    }

    // ====== BUTTON HANDLERS ======

    function setupButtonHandlers() {
        // Toggle overlay
        $('btn-toggle-overlay').addEventListener('click', async () => {
            const response = await sendMessage({ type: 'TOGGLE_OVERLAY' });

            if (response?.active) {
                statusOverlay.textContent = 'Đang bật';
                dotOverlay.className = 'status-dot active';
            } else {
                statusOverlay.textContent = 'Đang tắt';
                dotOverlay.className = 'status-dot';
            }
        });

        // Open side panel
        $('btn-open-panel').addEventListener('click', async () => {
            await sendMessage({
                type: 'OPEN_SIDE_PANEL',
                data: { action: 'translate' }
            });
            window.close(); // Close popup
        });

        // Open dashboard
        $('btn-open-dashboard').addEventListener('click', () => {
            chrome.tabs.create({
                url: chrome.runtime.getURL('dashboard/dashboard.html')
            });
            window.close();
        });

        // Settings
        $('link-settings').addEventListener('click', (e) => {
            e.preventDefault();
            // Open options page or settings tab
            chrome.tabs.create({
                url: chrome.runtime.getURL('dashboard/dashboard.html#settings')
            });
            window.close();
        });

        // Help
        $('link-help').addEventListener('click', (e) => {
            e.preventDefault();
            chrome.tabs.create({
                url: chrome.runtime.getURL('dashboard/dashboard.html#help')
            });
            window.close();
        });
    }

    // ====== MESSAGING ======

    function sendMessage(message) {
        return new Promise((resolve) => {
            try {
                chrome.runtime.sendMessage(message, (response) => {
                    if (chrome.runtime.lastError) {
                        console.warn(LOG, 'Message error:', chrome.runtime.lastError.message);
                        resolve(null);
                        return;
                    }
                    resolve(response);
                });
            } catch (e) {
                resolve(null);
            }
        });
    }

    // ====== START ======
    document.addEventListener('DOMContentLoaded', init);
})();
