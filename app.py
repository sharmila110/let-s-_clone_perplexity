import os
from flask import Flask, request, jsonify
from flask_cors import CORS
import google.generativeai as genai
from PyPDF2 import PdfReader
import io

app = Flask(__name__)
CORS(app)

# Configure Gemini with the provided API key
API_KEY = "AIzaSyAPyvO5JXIzv3znFRSs9ek1RLqpHp5Vlyg"
genai.configure(api_key=API_KEY)

# Use Gemini 2.5 Flash
model = genai.GenerativeModel('gemini-2.5-flash')

# In-memory chat sessions and PDF context
# chat_sessions[session_id] = { "chat": genai_chat_obj, "pdf_text": "..." }
chat_sessions = {}

def extract_text_from_pdf(file_stream):
    try:
        reader = PdfReader(file_stream)
        text = ""
        for page in reader.pages:
            page_text = page.extract_text()
            if page_text:
                text += page_text + "\n"
        return text
    except Exception as e:
        print(f"PDF Extraction Error: {str(e)}")
        return None

@app.route('/api/upload', methods=['POST'])
def upload_pdf():
    if 'file' not in request.files:
        return jsonify({"error": "No file part"}), 400
    
    file = request.files['file']
    session_id = request.form.get('sessionId', 'default')

    if file.filename == '':
        return jsonify({"error": "No selected file"}), 400

    if file and file.filename.endswith('.pdf'):
        pdf_text = extract_text_from_pdf(io.BytesIO(file.read()))
        if pdf_text:
            if session_id not in chat_sessions:
                chat_sessions[session_id] = {"chat": model.start_chat(history=[]), "pdf_text": ""}
            
            chat_sessions[session_id]["pdf_text"] = pdf_text
            return jsonify({"success": True, "message": "PDF processed successfully"})
        else:
            return jsonify({"error": "Could not extract text from PDF"}), 500
    
    return jsonify({"error": "Invalid file type. Please upload a PDF."}), 400

@app.route('/api/chat', methods=['POST'])
def chat():
    data = request.json
    user_message = data.get('message')
    session_id = data.get('sessionId', 'default')

    if not user_message:
        return jsonify({"error": "No message provided"}), 400

    try:
        # Get or create a chat session
        if session_id not in chat_sessions:
            chat_sessions[session_id] = {"chat": model.start_chat(history=[]), "pdf_text": ""}
        
        session_data = chat_sessions[session_id]
        chat_obj = session_data["chat"]
        pdf_context = session_data.get("pdf_text", "")

        # Augment the prompt with PDF context if it exists (RAG)
        final_prompt = user_message
        if pdf_context:
            final_prompt = f"Context from uploaded PDF:\n{pdf_context}\n\nUser Question: {user_message}\n\nPlease answer the question based on the context provided above if relevant."

        # Send message to Gemini
        response = chat_obj.send_message(final_prompt)
        
        return jsonify({
            "response": response.text,
            "sessionId": session_id
        })
    except Exception as e:
        print(f"Chat Error: {str(e)}")
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
