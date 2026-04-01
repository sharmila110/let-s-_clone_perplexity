document.addEventListener('DOMContentLoaded', () => {
    const mainInput = document.getElementById('main-input');
    const sendBtn = document.getElementById('send-btn');
    const uploadTrigger = document.getElementById('upload-trigger');
    const pdfUpload = document.getElementById('pdf-upload');
    const fileIndicator = document.getElementById('file-indicator');
    const fileNameSpan = document.getElementById('file-name');
    const removeFileBtn = document.getElementById('remove-file');
    const chips = document.querySelectorAll('.chip');
    const promptListItems = document.querySelectorAll('.prompt-item');

    // 1. Auto-resize textarea as user types
    mainInput.addEventListener('input', () => {
        mainInput.style.height = 'auto';
        mainInput.style.height = (mainInput.scrollHeight) + 'px';
    });

    // 2. Chip selection logic
    chips.forEach(chip => {
        chip.addEventListener('click', () => {
            // Remove active class from all chips
            chips.forEach(c => c.classList.remove('active'));
            // Add active class to clicked chip
            chip.classList.add('active');
            
            // In a real app, this would refresh the prompt list below.
            // For now, let's just add a small fade-in effect to the list
            const promptList = document.querySelector('.prompt-list');
            promptList.style.opacity = '0';
            setTimeout(() => {
                promptList.style.opacity = '1';
                promptList.style.transition = 'opacity 0.3s ease';
            }, 100);
        });
    });

    // 3. Prompt item interaction
    promptListItems.forEach(item => {
        item.addEventListener('click', () => {
            const promptText = item.textContent.trim();
            mainInput.value = promptText;
            mainInput.focus();
            // Trigger auto-resize after setting value
            mainInput.dispatchEvent(new Event('input'));
        });
    });

    // 4. Send message to backend
    async function sendMessage() {
        const message = mainInput.value.trim();
        if (!message) return;

        // Add user message to UI
        addMessageToUI('user', message);
        mainInput.value = '';
        mainInput.style.height = 'auto';

        // Add loading indicator
        const loadingId = addLoadingIndicator();

        try {
            const response = await fetch('http://127.0.0.1:5000/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: message })
            });

            const data = await response.json();
            
            // Remove loading and add AI response
            removeLoadingIndicator(loadingId);
            if (data.response) {
                addMessageToUI('ai', data.response);
            } else {
                addMessageToUI('ai', "Error: " + (data.error || "Unknown error"));
            }
        } catch (error) {
            removeLoadingIndicator(loadingId);
            addMessageToUI('ai', "Error: Could not connect to backend.");
            console.error("Fetch error:", error);
        }
    }

    function addMessageToUI(sender, text) {
        const chatHistory = document.getElementById('chat-history');
        const msgDiv = document.createElement('div');
        msgDiv.className = `message ${sender}-message`;
        msgDiv.textContent = text;
        chatHistory.appendChild(msgDiv);
        chatHistory.scrollTop = chatHistory.scrollHeight;
    }

    function addLoadingIndicator() {
        const chatHistory = document.getElementById('chat-history');
        const id = 'loading-' + Date.now();
        const loadingDiv = document.createElement('div');
        loadingDiv.id = id;
        loadingDiv.className = 'loading-indicator';
        loadingDiv.innerHTML = '<i data-lucide="loader-2"></i><span>Gemini is thinking...</span>';
        chatHistory.appendChild(loadingDiv);
        lucide.createIcons();
        chatHistory.scrollTop = chatHistory.scrollHeight;
        return id;
    }

    function removeLoadingIndicator(id) {
        const el = document.getElementById(id);
        if (el) el.remove();
    }

    // Handle Enter key for sending (but allow Shift+Enter for new lines)
    mainInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });

    // Handle Click for sending
    sendBtn.addEventListener('click', () => {
        sendMessage();
    });

    // Handle File Upload
    uploadTrigger.addEventListener('click', () => {
        pdfUpload.click();
    });

    pdfUpload.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const formData = new FormData();
        formData.append('file', file);
        formData.append('sessionId', 'default'); // For simplicity in this demo

        try {
            // Show temporary loading state
            uploadTrigger.innerHTML = '<i data-lucide="loader-2" class="spin"></i>';
            lucide.createIcons();

            const response = await fetch('http://127.0.0.1:5000/api/upload', {
                method: 'POST',
                body: formData
            });

            const data = await response.json();
            
            if (data.success) {
                // Show file indicator
                fileIndicator.style.display = 'inline-flex';
                fileNameSpan.textContent = file.name;
                uploadTrigger.innerHTML = '<i data-lucide="plus"></i>';
            } else {
                alert("Upload failed: " + data.error);
                uploadTrigger.innerHTML = '<i data-lucide="plus"></i>';
            }
            lucide.createIcons();
        } catch (error) {
            console.error("Upload error:", error);
            alert("Error connecting to server for upload.");
            uploadTrigger.innerHTML = '<i data-lucide="plus"></i>';
            lucide.createIcons();
        }
    });

    removeFileBtn.addEventListener('click', () => {
        fileIndicator.style.display = 'none';
        pdfUpload.value = ''; // Clear file input
        // Optionally notify backend to clear context
    });

    // 5. Focus main input on load
    mainInput.focus();
});
