/**
 * Laksit AI 2030 - Advanced UI Controller
 * Menangani: Drag-drop, File upload, Markdown rendering, Voice, Mobile responsive
 */

class LaksitUI2030 {
    constructor() {
        this.elements = {
            chatContainer: document.getElementById('chat-container'),
            userInput: document.getElementById('user-input'),
            sendButton: document.getElementById('send-message'),
            fileInput: document.getElementById('file-input'),
            filePreview: document.getElementById('file-preview'),
            uploadZone: document.getElementById('upload-zone'),
            metricsGrid: document.getElementById('metrics-grid'),
            mobileToggle: document.getElementById('mobile-toggle'),
            closeMobileChat: document.getElementById('close-mobile-chat')
        };
        
        this.state = {
            currentFile: null,
            isRecording: false,
            conversationHistory: [],
            isMobileChatOpen: false,
            dragSrcEl: null
        };
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.setupDragAndDrop();
        this.setupVoiceRecognition();
        this.setupTextareaAutoResize();
        this.setupMobileResponsiveness();
        
        // Initialize clock
        this.updateClock();
        setInterval(() => this.updateClock(), 1000);
        
        console.log('🚀 Laksit AI 2030 Interface Initialized');
    }

    setupEventListeners() {
        // Send message
        this.elements.sendButton.addEventListener('click', () => this.handleSend());
        
        this.elements.userInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.handleSend();
            }
        });

        // File handling
        this.elements.fileInput.addEventListener('change', (e) => this.handleFileSelect(e));
        
        // Drag & Drop untuk file upload
        const dropZone = this.elements.uploadZone;
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
            dropZone.addEventListener(eventName, (e) => {
                e.preventDefault();
                e.stopPropagation();
            });
        });

        dropZone.addEventListener('dragenter', () => {
            dropZone.classList.add('drag-over', 'border-cyan-500', 'bg-cyan-500/10');
        });

        dropZone.addEventListener('dragleave', () => {
            dropZone.classList.remove('drag-over', 'border-cyan-500', 'bg-cyan-500/10');
        });

        dropZone.addEventListener('drop', (e) => {
            dropZone.classList.remove('drag-over');
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                this.processFile(files[0]);
            }
        });

        // Clear chat functionality (double click header)
        document.querySelector('.glass-panel h1').addEventListener('dblclick', () => {
            if (confirm('Reset Laksit AI?')) {
                this.clearChat();
            }
        });
    }

    setupDragAndDrop() {
        const cards = document.querySelectorAll('.draggable-card');
        
        cards.forEach(card => {
            card.addEventListener('dragstart', (e) => {
                this.state.dragSrcEl = card;
                card.classList.add('dragging');
                e.dataTransfer.effectAllowed = 'move';
            });

            card.addEventListener('dragend', () => {
                card.classList.remove('dragging');
                document.querySelectorAll('.draggable-card').forEach(c => {
                    c.classList.remove('drag-over');
                });
            });

            card.addEventListener('dragover', (e) => {
                e.preventDefault();
                if (this.state.dragSrcEl !== card) {
                    card.classList.add('drag-over');
                }
            });

            card.addEventListener('dragleave', () => {
                card.classList.remove('drag-over');
            });

            card.addEventListener('drop', (e) => {
                e.preventDefault();
                card.classList.remove('drag-over');
                
                if (this.state.dragSrcEl !== card) {
                    const grid = this.elements.metricsGrid;
                    const allCards = [...grid.children];
                    const srcIndex = allCards.indexOf(this.state.dragSrcEl);
                    const targetIndex = allCards.indexOf(card);
                    
                    if (srcIndex < targetIndex) {
                        grid.insertBefore(this.state.dragSrcEl, card.nextSibling);
                    } else {
                        grid.insertBefore(this.state.dragSrcEl, card);
                    }
                    
                    // Animation feedback
                    this.state.dragSrcEl.style.animation = 'none';
                    this.state.dragSrcEl.offsetHeight; // Trigger reflow
                    this.state.dragSrcEl.style.animation = 'pulse 0.3s ease';
                }
            });
        });
    }

    setupVoiceRecognition() {
        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            console.warn('Browser tidak mendukung Web Speech API');
            return;
        }

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        this.recognition = new SpeechRecognition();
        this.recognition.lang = 'id-ID';
        this.recognition.continuous = false;
        this.recognition.interimResults = true;

        this.recognition.onstart = () => {
            this.state.isRecording = true;
            this.elements.userInput.placeholder = "🎙️ Mendengarkan...";
            this.elements.userInput.parentElement.classList.add('ring-2', 'ring-pink-500', 'ring-opacity-50');
        };

        this.recognition.onresult = (event) => {
            const transcript = Array.from(event.results)
                .map(result => result[0].transcript)
                .join('');
            this.elements.userInput.value = transcript;
            this.autoResizeTextarea();
        };

        this.recognition.onerror = (event) => {
            console.error('Speech recognition error', event.error);
            this.showToast('Error: ' + event.error, 'error');
        };

        this.recognition.onend = () => {
            this.state.isRecording = false;
            this.elements.userInput.placeholder = "Ketik pesan atau upload file...";
            this.elements.userInput.parentElement.classList.remove('ring-2', 'ring-pink-500', 'ring-opacity-50');
        };
    }

    setupTextareaAutoResize() {
        const textarea = this.elements.userInput;
        const autoResize = () => {
            textarea.style.height = 'auto';
            textarea.style.height = Math.min(textarea.scrollHeight, 200) + 'px';
        };
        
        textarea.addEventListener('input', autoResize);
    }

    setupMobileResponsiveness() {
        // Toggle mobile chat
        this.elements.mobileToggle?.addEventListener('click', () => {
            document.getElementById('chat-panel').classList.add('open');
            document.body.style.overflow = 'hidden';
        });

        this.elements.closeMobileChat?.addEventListener('click', () => {
            document.getElementById('chat-panel').classList.remove('open');
            document.body.style.overflow = '';
        });

        // Handle resize
        window.addEventListener('resize', () => {
            if (window.innerWidth >= 1024) {
                document.getElementById('chat-panel').classList.remove('open');
                document.body.style.overflow = '';
            }
        });
    }

    async handleSend() {
        const message = this.elements.userInput.value.trim();
        if (!message && !this.state.currentFile) return;

        // Disable input
        this.elements.userInput.disabled = true;
        this.elements.sendButton.disabled = true;

        // Add user message
        const displayMessage = this.state.currentFile 
            ? `📎 ${this.state.currentFile.name}\n\n${message}` 
            : message;
            
        this.addMessage(displayMessage, 'user');

        // Clear input
        this.elements.userInput.value = '';
        this.elements.userInput.style.height = 'auto';

        // Show typing indicator
        this.showTypingIndicator();

        try {
            // Panggil API dengan file support
            const response = await window.laksitAI.generateResponse(message, this.state.currentFile);
            
            this.removeTypingIndicator();
            
            if (response.type === 'image') {
                this.addImageMessage(response.url, response.prompt);
            } else {
                this.addMessage(response.text, 'ai', response.metadata);
            }
            
            this.updateMetrics();
            
        } catch (error) {
            this.removeTypingIndicator();
            this.addMessage("⚠️ Neural network encountering interference. Switching to offline mode.", 'system');
        }

        // Re-enable input
        this.elements.userInput.disabled = false;
        this.elements.sendButton.disabled = false;
        this.elements.userInput.focus();

        // Clear file setelah send
        if (this.state.currentFile) {
            this.clearFile();
        }
    }

    handleFileSelect(event) {
        const file = event.target.files[0];
        if (file) {
            this.processFile(file);
        }
    }

    processFile(file) {
        // Validasi ukuran (max 10MB)
        if (file.size > 10 * 1024 * 1024) {
            this.showToast('File terlalu besar. Maksimum 10MB.', 'error');
            return;
        }

        this.state.currentFile = file;
        
        // Update UI preview
        const preview = this.elements.filePreview;
        const iconEl = document.getElementById('file-icon');
        
        // Set icon berdasarkan type
        let iconHtml = '<i data-lucide="file" class="w-6 h-6 text-cyan-400"></i>';
        if (file.type.startsWith('image/')) {
            iconHtml = '<i data-lucide="image" class="w-6 h-6 text-purple-400"></i>';
        } else if (file.type.includes('pdf')) {
            iconHtml = '<i data-lucide="file-text" class="w-6 h-6 text-red-400"></i>';
        } else if (file.type.includes('audio')) {
            iconHtml = '<i data-lucide="music" class="w-6 h-6 text-pink-400"></i>';
        }
        
        iconEl.innerHTML = iconHtml;
        document.getElementById('file-name').textContent = file.name;
        document.getElementById('file-size').textContent = this.formatBytes(file.size);
        
        preview.classList.remove('hidden');
        lucide.createIcons();
        
        // Sembunyikan upload zone
        this.elements.uploadZone.classList.add('hidden');
        
        // Focus input
        this.elements.userInput.focus();
        this.showToast(`File ${file.name} siap diupload`, 'success');
    }

    clearFile() {
        this.state.currentFile = null;
        this.elements.filePreview.classList.add('hidden');
        this.elements.fileInput.value = '';
        document.getElementById('file-name').textContent = '';
        document.getElementById('file-size').textContent = '';
    }

    addMessage(text, sender, metadata = null) {
        const div = document.createElement('div');
        div.className = 'flex gap-3 mb-4 opacity-0 translate-y-4 transition-all duration-300';
        
        const isUser = sender === 'user';
        const isSystem = sender === 'system';
        
        let avatarHtml = '';
        if (isUser) {
            avatarHtml = `<div class="w-8 h-8 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 flex items-center justify-center flex-shrink-0"><i data-lucide="user" class="w-4 h-4 text-white"></i></div>`;
        } else if (isSystem) {
            avatarHtml = `<div class="w-8 h-8 rounded-full bg-gradient-to-r from-yellow-500 to-orange-600 flex items-center justify-center flex-shrink-0"><i data-lucide="alert-triangle" class="w-4 h-4 text-white"></i></div>`;
        } else {
            avatarHtml = `<div class="w-8 h-8 rounded-full bg-gradient-to-r from-cyan-500 to-purple-600 flex items-center justify-center flex-shrink-0"><i data-lucide="bot" class="w-4 h-4 text-white"></i></div>`;
        }
        
        // Parse markdown untuk AI messages
        let contentHtml = text;
        if (!isUser && !isSystem) {
            contentHtml = marked.parse(text);
        } else {
            contentHtml = this.escapeHtml(text).replace(/\n/g, '<br>');
        }
        
        const bgClass = isUser 
            ? 'bg-emerald-500/10 border-emerald-500/20 rounded-tr-none' 
            : isSystem 
                ? 'bg-yellow-500/10 border-yellow-500/20' 
                : 'glass-panel border-cyan-500/20 rounded-tl-none';
        
        const textClass = isUser ? 'text-emerald-100' : isSystem ? 'text-yellow-100' : 'text-gray-100';
        
        let metaHtml = '';
        if (metadata && !isUser) {
            metaHtml = `<div class="flex gap-3 mt-2 pt-2 border-t border-white/10 text-xs text-gray-500">
                <span class="flex items-center gap-1"><i data-lucide="zap" class="w-3 h-3"></i> ${metadata.responseTime}ms</span>
                <span class="flex items-center gap-1"><i data-lucide="cpu" class="w-3 h-3"></i> ${metadata.model}</span>
            </div>`;
        }
        
        div.innerHTML = `
            ${avatarHtml}
            <div class="flex-1 ${isUser ? 'flex justify-end' : ''}">
                <div class="${bgClass} rounded-2xl p-4 max-w-[90%] border backdrop-blur-sm">
                    <div class="text-sm ${textClass} prose prose-invert prose-sm max-w-none">
                        ${contentHtml}
                    </div>
                    ${metaHtml}
                </div>
            </div>
        `;
        
        this.elements.chatContainer.appendChild(div);
        
        // Highlight code blocks
        if (!isUser && !isSystem) {
            div.querySelectorAll('pre code').forEach((block) => {
                hljs.highlightElement(block);
                // Add copy button
                this.addCopyButton(block.parentElement);
            });
        }
        
        // Animate in
        requestAnimationFrame(() => {
            div.classList.remove('opacity-0', 'translate-y-4');
        });
        
        lucide.createIcons();
        this.scrollToBottom();
        
        // Save history
        this.state.conversationHistory.push({
            role: sender,
            content: text,
            timestamp: new Date(),
            metadata: metadata
        });
    }

    addImageMessage(url, prompt) {
        const div = document.createElement('div');
        div.className = 'flex gap-3 mb-4';
        div.innerHTML = `
            <div class="w-8 h-8 rounded-full bg-gradient-to-r from-cyan-500 to-purple-600 flex items-center justify-center flex-shrink-0">
                <i data-lucide="bot" class="w-4 h-4 text-white"></i>
            </div>
            <div class="flex-1">
                <div class="glass-panel rounded-2xl p-4 border-cyan-500/20">
                    <p class="text-sm text-gray-400 mb-3">🎨 Generated: "${prompt}"</p>
                    <img src="${url}" alt="${prompt}" class="rounded-lg w-full max-w-md shadow-lg shadow-cyan-500/20" loading="lazy">
                    <div class="flex gap-2 mt-3">
                        <a href="${url}" download="laksit-generated.png" class="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-400 text-xs hover:bg-cyan-500/30 transition-colors">
                            <i data-lucide="download" class="w-3 h-3"></i> Download
                        </a>
                        <button class="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-purple-500/20 text-purple-400 text-xs hover:bg-purple-500/30 transition-colors">
                            <i data-lucide="refresh-cw" class="w-3 h-3"></i> Regenerate
                        </button>
                    </div>
                </div>
            </div>
        `;
        this.elements.chatContainer.appendChild(div);
        lucide.createIcons();
        this.scrollToBottom();
    }

    addCopyButton(preElement) {
        const button = document.createElement('button');
        button.className = 'absolute top-2 right-2 p-1.5 rounded bg-white/10 hover:bg-white/20 text-gray-400 hover:text-cyan-400 transition-colors opacity-0 group-hover:opacity-100';
        button.innerHTML = '<i data-lucide="copy" class="w-4 h-4"></i>';
        button.onclick = () => {
            const code = preElement.querySelector('code').textContent;
            navigator.clipboard.writeText(code);
            button.innerHTML = '<i data-lucide="check" class="w-4 h-4 text-green-400"></i>';
            lucide.createIcons();
            setTimeout(() => {
                button.innerHTML = '<i data-lucide="copy" class="w-4 h-4"></i>';
                lucide.createIcons();
            }, 2000);
        };
        
        preElement.style.position = 'relative';
        preElement.classList.add('group');
        preElement.appendChild(button);
    }

    showTypingIndicator() {
        const div = document.createElement('div');
        div.id = 'typing-indicator';
        div.className = 'flex gap-3 mb-4';
        div.innerHTML = `
            <div class="w-8 h-8 rounded-full bg-gradient-to-r from-cyan-500 to-purple-600 flex items-center justify-center animate-pulse">
                <i data-lucide="activity" class="w-4 h-4 text-white"></i>
            </div>
            <div class="glass-panel rounded-2xl rounded-tl-none p-4 flex items-center gap-2">
                <div class="typing-dots"><span></span><span></span><span></span></div>
                <span class="text-xs text-gray-500 ml-2">Neural processing...</span>
            </div>
        `;
        this.elements.chatContainer.appendChild(div);
        lucide.createIcons();
        this.scrollToBottom();
    }

    removeTypingIndicator() {
        const el = document.getElementById('typing-indicator');
        if (el) {
            el.style.opacity = '0';
            setTimeout(() => el.remove(), 300);
        }
    }

    scrollToBottom() {
        this.elements.chatContainer.scrollTop = this.elements.chatContainer.scrollHeight;
    }

    updateMetrics() {
        const stats = window.laksitAI.getStats();
        document.getElementById('total-queries').textContent = stats.queries.toLocaleString();
        
        // Update activity list
        const activityList = document.getElementById('activity-list');
        const newActivity = document.createElement('div');
        newActivity.className = 'flex items-center gap-3 p-3 rounded-lg bg-white/5 hover:bg-white/10 transition-colors cursor-pointer animate-pulse';
        newActivity.innerHTML = `
            <div class="w-8 h-8 rounded-full bg-cyan-500/20 flex items-center justify-center">
                <i data-lucide="message-square" class="w-4 h-4 text-cyan-400"></i>
            </div>
            <div class="flex-1">
                <p class="text-sm text-gray-300">Query baru diproses</p>
                <p class="text-xs text-gray-500">Baru saja</p>
            </div>
        `;
        activityList.insertBefore(newActivity, activityList.firstChild);
        lucide.createIcons();
    }

    clearChat() {
        this.elements.chatContainer.innerHTML = '';
        this.state.conversationHistory = [];
        window.laksitAI.clearHistory();
        this.showToast('Sistem direset ke keadaan awal', 'success');
    }

    showToast(message, type = 'info') {
        // Simple toast implementation
        const toast = document.createElement('div');
        const colors = {
            success: 'bg-emerald-500/90',
            error: 'bg-red-500/90',
            info: 'bg-cyan-500/90'
        };
        
        toast.className = `fixed bottom-4 right-4 ${colors[type]} text-white px-4 py-2 rounded-lg shadow-lg transform translate-y-10 transition-all duration-300 z-50`;
        toast.textContent = message;
        document.body.appendChild(toast);
        
        requestAnimationFrame(() => {
            toast.classList.remove('translate-y-10');
        });
        
        setTimeout(() => {
            toast.classList.add('translate-y-10', 'opacity-0');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    autoResizeTextarea() {
        const textarea = this.elements.userInput;
        textarea.style.height = 'auto';
        textarea.style.height = Math.min(textarea.scrollHeight, 200) + 'px';
    }

    updateClock() {
        const clock = document.getElementById('realtime-clock');
        if (clock) {
            clock.textContent = new Date().toLocaleTimeString('id-ID', { hour12: false });
        }
    }

    formatBytes(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    startVoice() {
        if (this.recognition && !this.state.isRecording) {
            try {
                this.recognition.start();
            } catch (e) {
                console.error('Voice recognition error:', e);
            }
        }
    }
}

// Global functions untuk onclick handlers
window.insertPrompt = (text) => {
    const input = document.getElementById('user-input');
    if (input) {
        input.value = text;
        input.focus();
        input.style.height = 'auto';
        input.style.height = Math.min(input.scrollHeight, 200) + 'px';
    }
};

window.toggleUploadZone = () => {
    const zone = document.getElementById('upload-zone');
    zone.classList.toggle('hidden');
};

window.triggerFileUpload = () => {
    document.getElementById('file-input').click();
};

window.handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file && window.laksitUI) {
        window.laksitUI.processFile(file);
    }
};

window.clearFile = () => {
    if (window.laksitUI) {
        window.laksitUI.clearFile();
    }
};

window.startVoiceInput = () => {
    if (window.laksitUI) {
        window.laksitUI.startVoice();
    }
};

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    window.laksitUI = new LaksitUI2030();
});