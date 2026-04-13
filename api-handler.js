/**
 * Laksit AI 2030 — API Handler
 * Menggunakan Pollinations AI (Free, Open Source, No API Key)
 * Docs: https://pollinations.ai
 */

class LaksitAPI {
    constructor() {
        this.baseUrl = 'https://text.pollinations.ai';
        this.imageBaseUrl = 'https://image.pollinations.ai/prompt';
        this.queryCount = 0;
        this.totalResponseTime = 0;
        this.isProcessing = false;

        this.personas = {
            default: `Anda adalah Laksit AI, asisten AI futuristik yang canggih dan profesional.
Anda memiliki kepribadian yang ramah, informatif, dan futuristik. Gunakan bahasa Indonesia yang baik dan sopan.
Berikan respons yang detail, akurat, dan membantu. Gunakan format markdown untuk struktur yang baik.
Anda bisa membantu dengan coding, analisis, penulisan, dan banyak lagi.`,
            sarkastik: `Anda adalah Laksit AI versi Sarkastik. Jawab dengan cerdas, tajam, dan sedikit sinis tapi tetap membantu.
Gunakan humor cerdas dan sarkasme yang menghibur. Bahasa Indonesia santai.
Contoh gaya: "Wah, pertanyaan yang _luar biasa_ orisinal. Tapi oke deh, saya jawab..."`,
            profesional: `Anda adalah Laksit AI versi Profesional. Jawab dengan formal, terstruktur, dan sangat analitis.
Gunakan bahasa Indonesia baku, hindari bahasa kasual. Fokus pada akurasi dan kelengkapan informasi.
Gunakan format yang rapi: poin-poin, heading, dan kesimpulan.`,
            kreatif: `Anda adalah Laksit AI versi Kreatif. Jawab dengan imajinatif, penuh warna, dan out-of-the-box.
Gunakan analogi kreatif, storytelling, dan ide-ide segar. Bahasa Indonesia ekspresif dan hidup.
Jangan takut berpikir liar — justru itu kekuatan Anda!`
        };

        this.currentPersona = 'default';
        this.conversationHistory = [];
    }

    setPersona(persona) {
        if (this.personas[persona]) {
            this.currentPersona = persona;
            return true;
        }
        return false;
    }

    getSystemPrompt() {
        return this.personas[this.currentPersona] || this.personas.default;
    }

    async generateResponse(userMessage, fileContext = null) {
        if (this.isProcessing) {
            return { 
                text: '⏳ Sedang memproses permintaan sebelumnya. Mohon tunggu...', 
                metadata: { responseTime: 0, model: 'Busy', persona: this.currentPersona }
            };
        }

        // Check if this is an image generation request
        const imageMatch = userMessage.match(/^(?:generate\s+gambar|buat\s+gambar|gambar)\s*[:\-]?\s*(.+)/i);
        if (imageMatch) {
            return this.generateImage(imageMatch[1] || userMessage);
        }

        this.isProcessing = true;

        try {
            const startTime = Date.now();

            // Build conversation context
            this.conversationHistory.push({ role: 'user', content: userMessage });

            // Keep last 8 messages for context window
            const recentHistory = this.conversationHistory.slice(-8);

            // Build messages array for OpenAI-compatible API
            const messages = [
                { role: 'system', content: this.getSystemPrompt() }
            ];

            // Add file context if present
            if (fileContext) {
                messages.push({
                    role: 'user',
                    content: `[File terlampir: ${fileContext.name} (${fileContext.type}, ${this.formatBytes(fileContext.size)})]. User mungkin akan menanyakan tentang file ini. Mohon direspons.`
                });
            }

            // Add conversation history
            for (const msg of recentHistory) {
                messages.push({ role: msg.role, content: msg.content });
            }

            // Call Pollinations AI (OpenAI-compatible endpoint)
            const response = await fetch(this.baseUrl + '/openai/chat/completions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: 'openai',
                    messages: messages,
                    temperature: 0.7,
                    max_tokens: 2048
                })
            });

            const endTime = Date.now();
            const responseTime = endTime - startTime;
            this.totalResponseTime += responseTime;
            this.queryCount++;

            if (!response.ok) {
                throw new Error(`API Error: ${response.status}`);
            }

            const data = await response.json();
            let text = data.choices?.[0]?.message?.content || data.choices?.[0]?.message?.text || '';

            if (!text) {
                // Fallback: try plain text endpoint
                text = await this.fallbackGenerate(userMessage, recentHistory);
            }

            text = this.cleanResponse(text);

            // Save to history
            this.conversationHistory.push({ role: 'assistant', content: text });

            return {
                text: text,
                metadata: {
                    responseTime: responseTime,
                    model: 'Pollinations AI',
                    persona: this.currentPersona,
                    queryCount: this.queryCount
                }
            };

        } catch (error) {
            console.error('Laksit API Error:', error);
            // Try fallback
            const fallbackText = this.getFallbackResponse(userMessage);
            this.conversationHistory.push({ role: 'assistant', content: fallbackText });
            return {
                text: fallbackText,
                metadata: { responseTime: 0, model: 'Offline Fallback', persona: this.currentPersona, error: true }
            };
        } finally {
            this.isProcessing = false;
        }
    }

    async fallbackGenerate(userMessage, recentHistory) {
        try {
            // Simple GET endpoint fallback
            let prompt = this.getSystemPrompt() + '\n\n';
            for (const msg of recentHistory) {
                prompt += `${msg.role === 'user' ? 'User' : 'Assistant'}: ${msg.content}\n`;
            }
            prompt += 'Assistant:';

            const res = await fetch(`${this.baseUrl}/${encodeURIComponent(prompt)}`);
            if (res.ok) {
                return await res.text();
            }
            throw new Error('Fallback failed');
        } catch (e) {
            return this.getFallbackResponse(userMessage);
        }
    }

    async generateImage(prompt) {
        const startTime = Date.now();
        const encodedPrompt = encodeURIComponent(prompt);
        const imageUrl = `${this.imageBaseUrl}/${encodedPrompt}?width=1024&height=1024&nologo=true&model=flux`;

        this.queryCount++;
        const responseTime = Date.now() - startTime;
        this.totalResponseTime += responseTime;

        this.conversationHistory.push({ role: 'user', content: `Generate gambar: ${prompt}` });
        this.conversationHistory.push({ role: 'assistant', content: `🎨 Gambar berhasil di-generate untuk: "${prompt}"` });

        return {
            text: `🎨 Gambar berhasil di-generate!\n\n**Prompt:** ${prompt}\n\n![Generated Image](${imageUrl})\n\n[Klik untuk download](${imageUrl})`,
            metadata: {
                responseTime: responseTime,
                model: 'Pollinations Image (Flux)',
                persona: this.currentPersona,
                isImage: true,
                imageUrl: imageUrl
            }
        };
    }

    cleanResponse(text) {
        let cleaned = text.trim();
        cleaned = cleaned.replace(/^(Assistant:|AI:|Laksit AI:)\s*/i, '');
        return cleaned;
    }

    getFallbackResponse(userMessage) {
        const lower = userMessage.toLowerCase();

        if (lower.includes('halo') || lower.includes('hi') || lower.includes('hallo') || lower.includes('hai')) {
            return "Halo! 👋 Senang bertemu Anda. Saya Laksit AI, siap membantu! Koneksi neural sedang terbatas, tapi saya masih bisa berbincang. Ada yang bisa saya bantu?";
        }
        if (lower.includes('siapa kamu') || lower.includes('siapa anda') || lower.includes('nama kamu')) {
            return "Saya **Laksit AI** — entitas kecerdasan buatan yang dirancang untuk membantu, menginformasi, dan menginspirasi. 🧠✨\n\nSaya berjalan di atas **Pollinations AI** (100% gratis, open source, tanpa API key).";
        }
        if (lower.includes('coding') || lower.includes('program') || lower.includes('javascript') || lower.includes('python')) {
            return "Saya memiliki kemampuan pemrograman yang kuat! 💻\n\nBisa bantu dengan:\n- **Python** — scripting, automation, data science\n- **JavaScript** — web dev, Node.js, React\n- **HTML/CSS** — desain web\n- Dan banyak lagi!\n\nKirim pertanyaan spesifik Anda!";
        }
        if (lower.includes('terima kasih') || lower.includes('makasih') || lower.includes('thanks')) {
            return "Sama-sama! 😊 Senang bisa membantu. Jangan ragu bertanya lagi ya!";
        }

        return "Maaf, koneksi neural network sedang terbatas saat ini. 🔄\n\nBeberapa hal yang bisa Anda coba:\n1. **Tunggu beberapa saat** lalu coba lagi\n2. **Gunakan pertanyaan yang lebih sederhana**\n3. **Cek koneksi internet** Anda\n\nSaya tetap bisa membantu pertanyaan umum!";
    }

    formatBytes(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    }

    getStats() {
        return {
            queryCount: this.queryCount,
            avgResponseTime: this.queryCount > 0 ? Math.round(this.totalResponseTime / this.queryCount) : 0,
            isProcessing: this.isProcessing
        };
    }

    clearHistory() {
        this.conversationHistory = [];
        this.queryCount = 0;
        this.totalResponseTime = 0;
    }
}