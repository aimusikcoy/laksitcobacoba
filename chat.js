/**
 * Laksit AI 2030 — Chat Controller
 * Menangani: pesan, input, file, voice, history, markdown, persona, aksi pesan
 */

class LaksitChat {
    constructor(api, dashboard) {
        this.api = api;
        this.dashboard = dashboard;

        this.elements = {
            messages: document.getElementById('chat-messages'),
            input: document.getElementById('chat-input'),
            sendBtn: document.getElementById('btn-send'),
            fileInput: document.getElementById('file-input-hidden'),
            filePreview: document.getElementById('file-preview'),
            fileName: document.getElementById('file-name-preview'),
            fileSize: document.getElementById('file-size-preview'),
            fileIcon: document.getElementById('file-icon-preview'),
            dropZone: document.getElementById('upload-drop-zone'),
            suggestedPrompts: document.getElementById('suggested-prompts'),
            historyDrawer: document.getElementById('chat-history-drawer'),
            historyList: document.getElementById('chat-history-list'),
            personaSelect: document.getElementById('persona-select'),
            voiceBtn: document.getElementById('btn-voice'),
            charCount: document.getElementById('char-count'),
        };

        this.currentFile = null;
        this.isRecording = false;
        this.recognition = null;
        this.chatSessions = [];
        this.currentSessionId = null;
        this.lastAiMessageText = '';

        this.init();
    }

    init() {
        this.setupInputHandlers();
        this.setupFileHandlers();
        this.setupVoiceRecognition();
        this.setupHistoryDrawer();
        this.setupPersonaSelector();
        this.setupMobileChat();
        this.renderWelcomeMessage();
        this.loadChatHistory();
        this.createNewSession();
        console.log('💬 Chat controller initialized');
    }

    // === Input Handlers ===
    setupInputHandlers() {
        const input = this.elements.input;
        const sendBtn = this.elements.sendBtn;

        input.addEventListener('input', () => {
            this.autoResizeInput();
            sendBtn.disabled = !input.value.trim() && !this.currentFile;
            if (this.elements.charCount) {
                this.elements.charCount.textContent = input.value.length + ' chars';
            }
        });

        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.handleSend();
            }
        });

        sendBtn.addEventListener('click', () => this.handleSend());
    }

    autoResizeInput() {
        const input = this.elements.input;
        input.style.height = 'auto';
        input.style.height = Math.min(input.scrollHeight, 140) + 'px';
    }

    // === Send Message ===
    async handleSend() {
        const message = this.elements.input.value.trim();
        if (!message && !this.currentFile) return;

        // Disable input
        this.elements.input.disabled = true;
        this.elements.sendBtn.disabled = true;

        // Hide suggested prompts
        if (this.elements.suggestedPrompts) {
            this.elements.suggestedPrompts.style.display = 'none';
        }

        // Build display message
        const displayMsg = this.currentFile
            ? `📎 **${this.currentFile.name}**\n\n${message || 'Analisa file ini'}`
            : message;

        // Add user bubble
        this.addMessage(displayMsg, 'user');

        // Clear input
        this.elements.input.value = '';
        this.elements.input.style.height = 'auto';
        if (this.elements.charCount) this.elements.charCount.textContent = '0 chars';

        // Build file context
        const fileContext = this.currentFile ? {
            name: this.currentFile.name,
            type: this.currentFile.type,
            size: this.currentFile.size
        } : null;

        // Clear file
        if (this.currentFile) {
            this.dashboard.updateFilesProcessed();
            this.dashboard.updateMemory();
            this.dashboard.addActivity('file-up', 'magenta', `Upload: ${this.currentFile.name}`);
            this.clearFile();
        }

        // Show typing
        this.showTypingIndicator();

        try {
            const response = await this.api.generateResponse(message, fileContext);

            this.removeTypingIndicator();
            this.lastAiMessageText = response.text;
            this.addMessage(response.text, 'ai', response.metadata);

            // Update dashboard
            const stats = this.api.getStats();
            this.dashboard.updateQueryCount(stats.queryCount);
            this.dashboard.updateAvgResponse(stats.avgResponseTime);
            this.dashboard.addQueryDataPoint(stats.queryCount);
            this.dashboard.addResponseDataPoint(response.metadata.responseTime || 0);
            this.dashboard.updateMemory();
            this.dashboard.addActivity('message-square', 'cyan', `Query #${stats.queryCount} diproses`);

            // Save to session
            this.saveCurrentSession(message, response.text);

        } catch (err) {
            this.removeTypingIndicator();
            this.addMessage('⚠️ Neural network interference. Coba lagi dalam beberapa saat.', 'system');
            console.error('Send error:', err);
        }

        // Re-enable input
        this.elements.input.disabled = false;
        this.elements.sendBtn.disabled = true;
        this.elements.input.focus();
    }

    // === Add Message Bubble ===
    addMessage(text, sender, metadata = null) {
        const container = this.elements.messages;
        const wrapper = document.createElement('div');
        wrapper.className = 'flex gap-2.5 fade-in-up';

        const isUser = sender === 'user';
        const isSystem = sender === 'system';

        // Avatar
        let avatarHtml = '';
        if (isUser) {
            avatarHtml = `<div class="w-7 h-7 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center flex-shrink-0 mt-1"><i data-lucide="user" class="w-3.5 h-3.5 text-white"></i></div>`;
        } else if (isSystem) {
            avatarHtml = `<div class="w-7 h-7 rounded-full bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center flex-shrink-0 mt-1"><i data-lucide="alert-triangle" class="w-3.5 h-3.5 text-white"></i></div>`;
        } else {
            avatarHtml = `<div class="w-7 h-7 rounded-full bg-gradient-to-br from-neon-cyan to-neon-purple flex items-center justify-center flex-shrink-0 mt-1"><i data-lucide="bot" class="w-3.5 h-3.5 text-white"></i></div>`;
        }

        // Content
        let contentHtml = '';
        if (isUser || isSystem) {
            contentHtml = this.escapeHtml(text).replace(/\n/g, '<br>').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        } else {
            try {
                contentHtml = marked.parse(text);
            } catch (e) {
                contentHtml = this.escapeHtml(text).replace(/\n/g, '<br>');
            }
        }

        // Bubble class
        const bubbleClass = isUser ? 'bubble-user' : isSystem ? 'bubble-ai border-amber-500/20' : 'bubble-ai';
        const textColor = isUser ? 'text-emerald-100' : isSystem ? 'text-amber-100' : 'text-gray-200';

        // Metadata
        let metaHtml = '';
        if (metadata && !isUser && !isSystem && metadata.responseTime) {
            metaHtml = `<div class="flex items-center gap-3 mt-1.5 text-[10px] text-gray-600">
                <span>⚡ ${metadata.responseTime}ms</span>
                <span>🧠 ${metadata.model}</span>
                ${metadata.persona ? `<span>🎭 ${metadata.persona}</span>` : ''}
            </div>`;
        }

        // Action buttons (AI only)
        let actionsHtml = '';
        if (!isUser && !isSystem) {
            actionsHtml = `<div class="msg-actions">
                <button class="msg-action-btn copy-msg-btn" aria-label="Salin pesan"><i data-lucide="copy" class="w-3 h-3"></i> Copy</button>
                <button class="msg-action-btn regen-btn" aria-label="Regenerate"><i data-lucide="refresh-cw" class="w-3 h-3"></i> Regenerate</button>
                <button class="msg-action-btn share-btn" aria-label="Bagikan"><i data-lucide="share-2" class="w-3 h-3"></i> Share</button>
            </div>`;
        }

        wrapper.innerHTML = `
            ${isUser ? '<div class="flex-1"></div>' : avatarHtml}
            <div class="${isUser ? 'flex justify-end' : ''}" style="max-width:85%">
                <div class="${bubbleClass} p-3.5">
                    <div class="${textColor} markdown-body text-[13px] leading-relaxed">${contentHtml}</div>
                    ${metaHtml}
                    ${actionsHtml}
                </div>
            </div>
            ${isUser ? avatarHtml : ''}
        `;

        container.appendChild(wrapper);

        // Highlight code blocks
        if (!isUser && !isSystem) {
            wrapper.querySelectorAll('pre code').forEach(block => {
                hljs.highlightElement(block);
            });
            // Add copy buttons to code blocks
            wrapper.querySelectorAll('pre').forEach(pre => {
                const btn = document.createElement('button');
                btn.className = 'code-copy-btn';
                btn.textContent = 'Copy';
                btn.onclick = () => this.copyCodeBlock(btn, pre.querySelector('code'));
                pre.style.position = 'relative';
                pre.appendChild(btn);
            });

            // Wire up message action buttons
            const copyBtn = wrapper.querySelector('.copy-msg-btn');
            if (copyBtn) {
                copyBtn.addEventListener('click', () => {
                    navigator.clipboard.writeText(text).then(() => {
                        copyBtn.innerHTML = '<i data-lucide="check" class="w-3 h-3"></i> Copied!';
                        lucide.createIcons();
                        setTimeout(() => {
                            copyBtn.innerHTML = '<i data-lucide="copy" class="w-3 h-3"></i> Copy';
                            lucide.createIcons();
                        }, 2000);
                    });
                });
            }

            const regenBtn = wrapper.querySelector('.regen-btn');
            if (regenBtn) {
                regenBtn.addEventListener('click', () => this.regenerateMessage());
            }

            const shareBtn = wrapper.querySelector('.share-btn');
            if (shareBtn) {
                shareBtn.addEventListener('click', () => this.shareMessage());
            }
        }

        lucide.createIcons();
        this.scrollToBottom();
    }

    // === Typing Indicator ===
    showTypingIndicator() {
        const container = this.elements.messages;
        const div = document.createElement('div');
        div.id = 'typing-indicator';
        div.className = 'flex gap-2.5 fade-in-up';
        div.innerHTML = `
            <div class="w-7 h-7 rounded-full bg-gradient-to-br from-neon-cyan to-neon-purple flex items-center justify-center flex-shrink-0">
                <i data-lucide="bot" class="w-3.5 h-3.5 text-white animate-pulse"></i>
            </div>
            <div class="bubble-ai p-3.5 flex items-center gap-2">
                <div class="typing-dots">
                    <div class="typing-dot"></div>
                    <div class="typing-dot"></div>
                    <div class="typing-dot"></div>
                </div>
                <span class="text-[10px] text-gray-600 ml-1">Neural processing...</span>
            </div>
        `;
        container.appendChild(div);
        lucide.createIcons();
        this.scrollToBottom();
    }

    removeTypingIndicator() {
        const el = document.getElementById('typing-indicator');
        if (el) {
            el.style.opacity = '0';
            el.style.transform = 'translateY(-8px)';
            el.style.transition = 'all 0.25s';
            setTimeout(() => el.remove(), 260);
        }
    }

    // === Message Actions ===
    copyCodeBlock(btn, codeEl) {
        if (!codeEl) return;
        navigator.clipboard.writeText(codeEl.textContent).then(() => {
            btn.textContent = 'Copied!';
            btn.classList.add('copied');
            setTimeout(() => {
                btn.textContent = 'Copy';
                btn.classList.remove('copied');
            }, 2000);
        });
    }

    async regenerateMessage() {
        const lastUserMsg = this.api.conversationHistory
            .filter(m => m.role === 'user')
            .pop();

        if (!lastUserMsg) {
            LaksitApp.showToast('Tidak ada pesan untuk di-regenerate', 'error');
            return;
        }

        // Remove last AI from history
        const lastAiIdx = this.api.conversationHistory.map((m,i) => ({m,i})).filter(x => x.m.role === 'assistant').pop();
        if (lastAiIdx) {
            this.api.conversationHistory.splice(lastAiIdx.i, 1);
        }

        // Remove last AI bubble from UI
        const messages = this.elements.messages;
        const allBubbles = messages.querySelectorAll('.flex.fade-in-up');
        if (allBubbles.length > 0) {
            // Find last AI bubble (has .bubble-ai)
            for (let i = allBubbles.length - 1; i >= 0; i--) {
                if (allBubbles[i].querySelector('.bubble-ai:not(.border-amber-500\\/20)')) {
                    allBubbles[i].remove();
                    break;
                }
            }
        }

        this.showTypingIndicator();

        try {
            const response = await this.api.generateResponse(lastUserMsg.content);
            this.removeTypingIndicator();
            this.lastAiMessageText = response.text;
            this.addMessage(response.text, 'ai', response.metadata);

            const stats = this.api.getStats();
            this.dashboard.updateQueryCount(stats.queryCount);
            this.dashboard.updateAvgResponse(stats.avgResponseTime);
            this.dashboard.addActivity('refresh-cw', 'purple', 'Regenerate response');
        } catch (err) {
            this.removeTypingIndicator();
            this.addMessage('⚠️ Gagal regenerate. Coba lagi.', 'system');
        }
    }

    shareMessage() {
        const lastAiContent = this.api.conversationHistory
            .filter(m => m.role === 'assistant')
            .pop()?.content || '';

        if (navigator.share) {
            navigator.share({
                title: 'Laksit AI Response',
                text: lastAiContent
            }).catch(() => {});
        } else {
            navigator.clipboard.writeText(lastAiContent).then(() => {
                LaksitApp.showToast('Respons disalin ke clipboard!', 'success');
            });
        }
    }

    // === File Handling ===
    setupFileHandlers() {
        const fileInput = this.elements.fileInput;
        const dropZone = this.elements.dropZone;

        fileInput.addEventListener('change', (e) => {
            if (e.target.files[0]) this.processFile(e.target.files[0]);
        });

        if (dropZone) {
            ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(evt => {
                dropZone.addEventListener(evt, (e) => { e.preventDefault(); e.stopPropagation(); });
            });
            dropZone.addEventListener('dragenter', () => dropZone.classList.add('drag-over'));
            dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
            dropZone.addEventListener('drop', (e) => {
                dropZone.classList.remove('drag-over');
                dropZone.classList.add('hidden');
                if (e.dataTransfer.files[0]) this.processFile(e.dataTransfer.files[0]);
            });
            // Click to upload
            dropZone.addEventListener('click', () => {
                this.elements.fileInput.click();
            });
        }
    }

    processFile(file) {
        if (file.size > 10 * 1024 * 1024) {
            LaksitApp.showToast('File terlalu besar (max 10MB)', 'error');
            return;
        }

        this.currentFile = file;

        // Update preview
        this.elements.fileName.textContent = file.name;
        this.elements.fileSize.textContent = this.formatBytes(file.size);

        // Set icon
        let iconSvg = 'file';
        let iconColor = 'text-neon-cyan';
        if (file.type.startsWith('image/')) { iconSvg = 'image'; iconColor = 'text-neon-purple'; }
        else if (file.type.includes('pdf')) { iconSvg = 'file-text'; iconColor = 'text-red-400'; }
        else if (file.type.includes('audio')) { iconSvg = 'music'; iconColor = 'text-neon-magenta'; }
        else if (file.type.includes('video')) { iconSvg = 'video'; iconColor = 'text-neon-teal'; }

        this.elements.fileIcon.innerHTML = `<i data-lucide="${iconSvg}" class="w-4 h-4 ${iconColor}"></i>`;
        this.elements.filePreview.classList.remove('hidden');
        lucide.createIcons();

        // Hide drop zone
        if (this.elements.dropZone) this.elements.dropZone.classList.add('hidden');

        // Enable send
        this.elements.sendBtn.disabled = false;

        LaksitApp.showToast(`${file.name} siap diproses`, 'success');
    }

    clearFile() {
        this.currentFile = null;
        this.elements.filePreview.classList.add('hidden');
        this.elements.fileInput.value = '';
        this.elements.sendBtn.disabled = !this.elements.input.value.trim();
    }

    toggleUploadZone() {
        const zone = this.elements.dropZone;
        if (!zone) return;
        zone.classList.toggle('hidden');
    }

    uploadFile() {
        this.elements.fileInput.click();
    }

    formatBytes(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    }

    // === Voice Input ===
    setupVoiceRecognition() {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            console.warn('Web Speech API not supported');
            return;
        }

        this.recognition = new SpeechRecognition();
        this.recognition.lang = 'id-ID';
        this.recognition.continuous = false;
        this.recognition.interimResults = true;

        this.recognition.onstart = () => {
            this.isRecording = true;
            this.elements.voiceBtn?.classList.add('active', 'voice-recording');
            this.elements.input.placeholder = '🎙️ Mendengarkan...';
            LaksitApp.showToast('🎙️ Mendengarkan...', 'info');
        };

        this.recognition.onresult = (event) => {
            let transcript = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
                transcript += event.results[i][0].transcript;
            }
            this.elements.input.value = transcript;
            this.autoResizeInput();
            this.elements.sendBtn.disabled = !transcript.trim();
        };

        this.recognition.onerror = (event) => {
            console.error('Voice error:', event.error);
            LaksitApp.showToast('Voice error: ' + event.error, 'error');
            this.stopVoice();
        };

        this.recognition.onend = () => {
            this.stopVoice();
        };
    }

    startVoice() {
        if (this.recognition && !this.isRecording) {
            try {
                this.recognition.start();
            } catch (e) {
                console.error('Cannot start voice:', e);
                LaksitApp.showToast('Gagal memulai voice input', 'error');
            }
        } else if (!this.recognition) {
            LaksitApp.showToast('Browser tidak mendukung voice input', 'error');
        }
    }

    stopVoice() {
        this.isRecording = false;
        this.elements.voiceBtn?.classList.remove('active', 'voice-recording');
        this.elements.input.placeholder = 'Ketik pesan...';
    }

    // === Insert Prompt ===
    insertPrompt(text) {
        this.elements.input.value = text;
        this.autoResizeInput();
        this.elements.sendBtn.disabled = false;
        this.elements.input.focus();
        if (this.elements.charCount) {
            this.elements.charCount.textContent = text.length + ' chars';
        }
    }

    // === Persona ===
    setupPersonaSelector() {
        const select = this.elements.personaSelect;
        if (!select) return;

        select.addEventListener('change', (e) => {
            this.setPersona(e.target.value);
        });
    }

    setPersona(persona) {
        this.api.setPersona(persona);
        const label = document.getElementById('persona-label');
        const select = this.elements.personaSelect;

        const names = { default: 'Default', sarkastik: 'Sarkastik', profesional: 'Profesional', kreatif: 'Kreatif' };

        if (label) label.textContent = names[persona] || persona;
        if (select) select.value = persona;

        // Update settings modal too
        document.querySelectorAll('.persona-option').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.persona === persona);
        });

        LaksitApp.showToast(`Persona: ${names[persona] || persona}`, 'info');
    }

    // === Chat History ===
    setupHistoryDrawer() {
        const toggleBtn = document.getElementById('btn-chat-history-toggle');
        const drawer = this.elements.historyDrawer;
        const newChatBtn = document.getElementById('btn-new-chat');

        if (toggleBtn) {
            toggleBtn.addEventListener('click', () => {
                this.toggleHistoryDrawer();
            });
        }

        if (newChatBtn) {
            newChatBtn.addEventListener('click', () => this.createNewSession());
        }

        // Search
        const searchInput = document.getElementById('chat-search');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => this.filterHistory(e.target.value));
        }
    }

    toggleHistoryDrawer() {
        const drawer = this.elements.historyDrawer;
        if (!drawer) return;
        drawer.classList.toggle('hidden');
    }

    createNewSession() {
        const id = 'session_' + Date.now();
        this.currentSessionId = id;
        this.chatSessions.unshift({
            id: id,
            title: 'Chat Baru',
            preview: 'Mulai percakapan baru...',
            timestamp: new Date().toISOString(),
            messages: []
        });

        // Clear chat
        this.elements.messages.innerHTML = '';
        this.renderWelcomeMessage();

        // Clear API history
        this.api.clearHistory();

        // Re-show suggested prompts
        if (this.elements.suggestedPrompts) {
            this.elements.suggestedPrompts.style.display = 'flex';
        }

        this.renderHistoryList();
        LaksitApp.showToast('Chat baru dimulai', 'success');
    }

    loadChatHistory() {
        try {
            const saved = localStorage.getItem('laksit_chat_sessions');
            if (saved) {
                this.chatSessions = JSON.parse(saved);
            }
        } catch (e) {
            this.chatSessions = [];
        }
    }

    saveChatSessions() {
        try {
            localStorage.setItem('laksit_chat_sessions', JSON.stringify(this.chatSessions.slice(0, 30)));
        } catch (e) { /* quota exceeded */ }
    }

    saveCurrentSession(userMsg, aiMsg) {
        const session = this.chatSessions.find(s => s.id === this.currentSessionId);
        if (session) {
            session.messages.push({ user: userMsg, ai: aiMsg });
            session.preview = userMsg.substring(0, 60) + (userMsg.length > 60 ? '...' : '');
            session.title = userMsg.substring(0, 30) + (userMsg.length > 30 ? '...' : '');
            session.timestamp = new Date().toISOString();
        }
        this.renderHistoryList();
        this.saveChatSessions();
    }

    renderHistoryList() {
        const list = this.elements.historyList;
        if (!list) return;
        list.innerHTML = '';

        if (this.chatSessions.length === 0) {
            list.innerHTML = '<p class="text-[11px] text-gray-600 text-center py-2">Belum ada riwayat chat</p>';
            return;
        }

        this.chatSessions.forEach(session => {
            const btn = document.createElement('button');
            btn.className = `chat-history-item ${session.id === this.currentSessionId ? 'active' : ''}`;
            btn.textContent = session.title || 'Chat Baru';
            btn.title = session.preview || '';
            btn.onclick = () => this.switchSession(session.id);
            list.appendChild(btn);
        });
    }

    switchSession(sessionId) {
        this.currentSessionId = sessionId;
        const session = this.chatSessions.find(s => s.id === sessionId);
        if (!session) return;

        // Rebuild chat
        this.elements.messages.innerHTML = '';
        this.renderWelcomeMessage();

        // Restore messages
        session.messages.forEach(msg => {
            this.addMessage(msg.user, 'user');
            this.addMessage(msg.ai, 'ai');
        });

        // Restore API history
        this.api.conversationHistory = [];
        session.messages.forEach(msg => {
            this.api.conversationHistory.push({ role: 'user', content: msg.user });
            this.api.conversationHistory.push({ role: 'assistant', content: msg.ai });
        });
        this.api.queryCount = session.messages.length;

        if (this.elements.suggestedPrompts) {
            this.elements.suggestedPrompts.style.display = session.messages.length > 0 ? 'none' : 'flex';
        }

        this.renderHistoryList();
        this.elements.historyDrawer.classList.add('hidden');

        // Update dashboard
        const stats = this.api.getStats();
        this.dashboard.updateQueryCount(stats.queryCount);
    }

    filterHistory(query) {
        const items = this.elements.historyList?.querySelectorAll('.chat-history-item') || [];
        items.forEach(item => {
            item.style.display = item.textContent.toLowerCase().includes(query.toLowerCase()) ? '' : 'none';
        });
    }

    clearAllChats() {
        this.chatSessions = [];
        this.saveChatSessions();
        this.createNewSession();
        this.dashboard.updateQueryCount(0);
        this.dashboard.updateAvgResponse(0);
        LaksitApp.showToast('Semua riwayat chat dihapus', 'success');
        document.getElementById('settings-modal').classList.add('hidden');
    }

    // === Mobile Chat ===
    setupMobileChat() {
        const openBtn = document.getElementById('btn-toggle-chat');
        const closeBtn = document.getElementById('btn-close-chat');
        const overlay = document.getElementById('mobile-overlay');
        const chatPanel = document.getElementById('chat-panel');

        const openChat = () => {
            chatPanel?.classList.add('open');
            overlay?.classList.add('open');
            document.body.style.overflow = 'hidden';
        };

        const closeChat = () => {
            chatPanel?.classList.remove('open');
            overlay?.classList.remove('open');
            document.body.style.overflow = '';
        };

        openBtn?.addEventListener('click', openChat);
        closeBtn?.addEventListener('click', closeChat);
        overlay?.addEventListener('click', closeChat);

        window.addEventListener('resize', () => {
            if (window.innerWidth >= 1024) closeChat();
        });
    }

    // === Welcome Message ===
    renderWelcomeMessage() {
        const container = this.elements.messages;
        const div = document.createElement('div');
        div.className = 'flex gap-2.5 fade-in-up';
        div.innerHTML = `
            <div class="w-7 h-7 rounded-full bg-gradient-to-br from-neon-cyan to-neon-purple flex items-center justify-center flex-shrink-0 mt-1">
                <i data-lucide="sparkles" class="w-3.5 h-3.5 text-white"></i>
            </div>
            <div class="bubble-ai p-3.5" style="max-width:85%">
                <div class="text-gray-200 markdown-body text-[13px] leading-relaxed">
                    <p>Selamat datang di <strong class="text-neon-cyan">Laksit AI 2030</strong> ✨</p>
                    <p class="mt-2">Saya siap membantu dengan:</p>
                    <ul class="mt-1">
                        <li>💻 <strong>Coding</strong> & scripting</li>
                        <li>📊 <strong>Analisis</strong> data & tren</li>
                        <li>📄 <strong>Pemrosesan file</strong> (PDF, DOCX, dll)</li>
                        <li>🎨 <strong>Generate gambar</strong> & konten kreatif</li>
                        <li>🎙️ <strong>Voice input</strong></li>
                    </ul>
                    <p class="mt-2 text-gray-400 text-xs">🆓 100% Gratis • 🔓 Tanpa API Key • 🌐 Open Source</p>
                    <p class="mt-1 text-gray-500 text-xs">Coba salah satu prompt di bawah, atau ketik pesan langsung!</p>
                </div>
            </div>
        `;
        container.appendChild(div);
        lucide.createIcons();
    }

    // === Utilities ===
    scrollToBottom() {
        const el = this.elements.messages;
        requestAnimationFrame(() => {
            el.scrollTop = el.scrollHeight;
        });
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}