/**
 * Laksit AI 2030 — Main Application Controller
 * Menginisialisasi semua modul, toast, keyboard shortcuts, PWA
 */

class LaksitApp {
    constructor() {
        // Initialize modules
        this.api = new LaksitAPI();
        this.dashboard = new LaksitDashboard();
        this.chat = new LaksitChat(this.api, this.dashboard);

        // Setup global features
        this.setupKeyboardShortcuts();
        this.registerServiceWorker();

        console.log('🚀 Laksit AI 2030 — All systems operational');
    }

    // === Toast Notifications (static so it can be called from anywhere) ===
    static showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        if (!container) {
            // Fallback: create container
            const c = document.createElement('div');
            c.id = 'toast-container';
            c.className = 'fixed bottom-4 right-4 z-[200] flex flex-col gap-2 pointer-events-none';
            document.body.appendChild(c);
        }

        const toastContainer = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast-item toast-${type}`;
        toast.textContent = message;
        toast.setAttribute('role', 'alert');
        toastContainer.appendChild(toast);

        // Animate in
        requestAnimationFrame(() => {
            toast.classList.add('show');
        });

        // Auto remove
        setTimeout(() => {
            toast.classList.remove('show');
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 350);
        }, 3500);
    }

    // === Keyboard Shortcuts ===
    setupKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            // Don't trigger when typing in input/textarea (except specific combos)
            const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);

            // Ctrl+/ or Cmd+/ → Focus chat input
            if ((e.ctrlKey || e.metaKey) && e.key === '/') {
                e.preventDefault();
                this.chat.elements.input.focus();
            }

            // Escape → Close overlays
            if (e.key === 'Escape') {
                // Close mobile chat
                const chatPanel = document.getElementById('chat-panel');
                if (chatPanel?.classList.contains('open')) {
                    chatPanel.classList.remove('open');
                    document.getElementById('mobile-overlay')?.classList.remove('open');
                    document.body.style.overflow = '';
                }
                // Close history drawer
                this.chat.elements.historyDrawer?.classList.add('hidden');
                // Close settings modal
                document.getElementById('settings-modal')?.classList.add('hidden');
                // Close upload zone
                this.chat.elements.dropZone?.classList.add('hidden');
            }

            // Ctrl+Shift+N → New chat
            if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'N') {
                e.preventDefault();
                this.chat.createNewSession();
            }
        });
    }

    // === PWA Service Worker ===
    registerServiceWorker() {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('sw.js')
                .then(() => console.log('📱 PWA Service Worker registered'))
                .catch(err => console.warn('SW registration failed:', err));
        }
    }
}

// === Initialize on DOM Ready ===
document.addEventListener('DOMContentLoaded', () => {
    // Initialize Lucide icons
    lucide.createIcons();

    // Start the app
    window.LaksitApp = new LaksitApp();
});