/**
 * Laksit AI 2030 — Dashboard Controller
 * Menangani: metrik, sparkline SVG, drag-drop cards, aktivitas, clock
 */

class LaksitDashboard {
    constructor() {
        this.queryHistory = [];
        this.responseHistory = [];
        this.filesProcessed = 0;
        this.dragSrcEl = null;

        this.init();
    }

    init() {
        this.setupClock();
        this.setupDragAndDrop();
        this.renderSparklines();
        this.renderInitialActivities();
        console.log('📊 Dashboard initialized');
    }

    // === Clock ===
    setupClock() {
        const clockEl = document.getElementById('clock');
        const update = () => {
            if (clockEl) {
                clockEl.textContent = new Date().toLocaleTimeString('id-ID', { hour12: false });
            }
        };
        update();
        setInterval(update, 1000);
    }

    // === Drag & Drop Cards ===
    setupDragAndDrop() {
        const grid = document.getElementById('metrics-grid');
        if (!grid) return;

        const cards = grid.querySelectorAll('.draggable-card');

        cards.forEach(card => {
            card.addEventListener('dragstart', (e) => {
                this.dragSrcEl = card;
                card.classList.add('dragging');
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', card.dataset.cardId);
            });

            card.addEventListener('dragend', () => {
                card.classList.remove('dragging');
                grid.querySelectorAll('.draggable-card').forEach(c => c.classList.remove('drag-over'));
                this.dragSrcEl = null;
            });

            card.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (card !== this.dragSrcEl) {
                    card.classList.add('drag-over');
                }
            });

            card.addEventListener('dragleave', () => {
                card.classList.remove('drag-over');
            });

            card.addEventListener('drop', (e) => {
                e.preventDefault();
                card.classList.remove('drag-over');

                if (this.dragSrcEl && this.dragSrcEl !== card) {
                    const allCards = [...grid.children];
                    const srcIdx = allCards.indexOf(this.dragSrcEl);
                    const tgtIdx = allCards.indexOf(card);

                    if (srcIdx < tgtIdx) {
                        grid.insertBefore(this.dragSrcEl, card.nextSibling);
                    } else {
                        grid.insertBefore(this.dragSrcEl, card);
                    }

                    // Visual feedback
                    this.dragSrcEl.classList.add('fade-in-up');
                    setTimeout(() => this.dragSrcEl.classList.remove('fade-in-up'), 400);
                }
            });
        });
    }

    // === Update Metrics ===
    updateQueryCount(count) {
        const el = document.getElementById('metric-total-queries');
        if (el) el.textContent = count.toLocaleString();

        const qEl = document.getElementById('metric-query-count');
        if (qEl) qEl.textContent = count;
    }

    updateAvgResponse(ms) {
        const el = document.getElementById('metric-avg-response');
        if (el) el.textContent = ms;
    }

    updateFilesProcessed() {
        this.filesProcessed++;
        const el = document.getElementById('metric-files');
        if (el) el.textContent = this.filesProcessed;
    }

    updateMemory() {
        const el = document.getElementById('metric-memory');
        if (el) {
            const base = 4.2 + (this.filesProcessed * 0.1) + (this.queryHistory.length * 0.05);
            el.textContent = base.toFixed(1) + ' GB';
        }
    }

    // === Sparkline Rendering ===
    renderSparklines() {
        this.renderSparkline('sparkline-queries', this.queryHistory, '#00f0ff');
        this.renderSparkline('sparkline-response', this.responseHistory, '#a855f7');
    }

    renderSparkline(containerId, data, color) {
        const container = document.getElementById(containerId);
        if (!container) return;

        const points = data.length > 1 ? data : this.generatePlaceholderData(12);

        const width = 200;
        const height = 48;
        const step = width / Math.max(points.length - 1, 1);
        const maxVal = Math.max(...points, 1);
        const minVal = Math.min(...points, 0);
        const range = maxVal - minVal || 1;

        let pathD = '';
        let areaD = '';

        points.forEach((val, i) => {
            const x = i * step;
            const y = height - 4 - ((val - minVal) / range) * (height - 8);
            if (i === 0) {
                pathD += `M${x},${y}`;
                areaD += `M${x},${height} L${x},${y}`;
            } else {
                const prevX = (i - 1) * step;
                const cpX = (prevX + x) / 2;
                pathD += ` Q${cpX},${y} ${x},${y}`;
                areaD += ` Q${cpX},${y} ${x},${y}`;
            }
        });

        areaD += ` L${(points.length - 1) * step},${height} Z`;

        container.innerHTML = `
            <svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" class="w-full h-full">
                <defs>
                    <linearGradient id="grad-${containerId}" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stop-color="${color}" stop-opacity="0.3"/>
                        <stop offset="100%" stop-color="${color}" stop-opacity="0"/>
                    </linearGradient>
                </defs>
                <path d="${areaD}" fill="url(#grad-${containerId})"/>
                <path d="${pathD}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"
                    style="filter: drop-shadow(0 0 4px ${color}80)"/>
            </svg>
        `;
    }

    generatePlaceholderData(count) {
        const data = [];
        for (let i = 0; i < count; i++) {
            data.push(Math.random() * 80 + 20);
        }
        return data;
    }

    addQueryDataPoint(value) {
        this.queryHistory.push(value);
        if (this.queryHistory.length > 20) this.queryHistory.shift();
        this.renderSparkline('sparkline-queries', this.queryHistory, '#00f0ff');
    }

    addResponseDataPoint(ms) {
        this.responseHistory.push(ms);
        if (this.responseHistory.length > 20) this.responseHistory.shift();
        this.renderSparkline('sparkline-response', this.responseHistory, '#a855f7');
    }

    // === Activity Feed ===
    renderInitialActivities() {
        const initialItems = [
            { icon: 'sparkles', color: 'cyan', text: 'Selamat datang di Laksit AI 2030', time: 'Baru saja' },
            { icon: 'cpu', color: 'purple', text: 'Neural engine diinisialisasi', time: '1 menit lalu' },
            { icon: 'shield-check', color: 'teal', text: 'Sistem keamanan aktif', time: '2 menit lalu' },
        ];
        const list = document.getElementById('activity-list');
        if (!list) return;
        list.innerHTML = '';
        initialItems.forEach(item => list.appendChild(this.createActivityItem(item)));
        lucide.createIcons();
    }

    addActivity(icon, color, text) {
        const list = document.getElementById('activity-list');
        if (!list) return;
        const item = this.createActivityItem({ icon, color, text, time: 'Baru saja' });
        list.insertBefore(item, list.firstChild);
        lucide.createIcons();

        // Keep max 20 items
        while (list.children.length > 20) {
            list.removeChild(list.lastChild);
        }
    }

    createActivityItem({ icon, color, text, time }) {
        const colorMap = {
            cyan: { bg: 'rgba(0,240,255,0.1)', text: '#00f0ff' },
            purple: { bg: 'rgba(168,85,247,0.1)', text: '#a855f7' },
            magenta: { bg: 'rgba(255,0,170,0.1)', text: '#ff00aa' },
            teal: { bg: 'rgba(0,255,204,0.1)', text: '#00ffcc' },
            red: { bg: 'rgba(239,68,68,0.1)', text: '#f87171' }
        };
        const c = colorMap[color] || colorMap.cyan;

        const div = document.createElement('div');
        div.className = 'activity-item fade-in-up';
        div.innerHTML = `
            <div class="activity-icon" style="background:${c.bg}">
                <i data-lucide="${icon}" class="w-4 h-4" style="color:${c.text}"></i>
            </div>
            <div class="flex-1 min-w-0">
                <p class="text-xs text-gray-300 truncate">${text}</p>
                <p class="text-[10px] text-gray-600">${time}</p>
            </div>
        `;
        return div;
    }
}