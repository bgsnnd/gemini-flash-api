const express = require('express');
const dotenv = require('dotenv');
const multer = require('multer');
const fs = require('fs');
const { GoogleGenerativeAI } = require('@google/generative-ai');

dotenv.config();
const app = express();
app.use(express.json());

// === Konfigurasi Gemini ===
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

// === Konfigurasi Multer untuk upload ===
const upload = multer({ dest: 'uploads/' });

// === Fungsi konversi gambar ke format Gemini ===
function imageToGenerativePart(filePath, mimeType = "image/png") {
    return {
        inlineData: {
            data: fs.readFileSync(filePath).toString("base64"),
            mimeType
        }
    };
}

// === Endpoint generate teks ===
app.post('/generate-text', async (req, res) => {
    const { prompt } = req.body;
    if (!prompt) {
        return res.status(400).json({ error: "Prompt is required" });
    }

    try {
        const result = await model.generateContent(prompt);
        res.json({ output: result.response.text() });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// === Endpoint generate dari gambar ===
app.post('/generate-from-image', upload.single('image'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: "Image file is required" });
    }

    const prompt = req.body.prompt || 'Describe the image';
    const image = imageToGenerativePart(req.file.path, req.file.mimetype);

    try {
        const result = await model.generateContent([prompt, image]);
        res.json({ output: result.response.text() });
    } catch (error) {
        res.status(500).json({ error: error.message });
    } finally {
        fs.unlinkSync(req.file.path);
    }
});

// === Endpoint generate dari dokumen ===
app.post('/generate-from-document', upload.single('document'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: "Document file is required" });
    }

    const filePath = req.file.path;
    const buffer = fs.readFileSync(filePath);
    const base64Data = buffer.toString('base64');
    const mimeType = req.file.mimetype;

    try {
        const documentPart = {
            inlineData: { data: base64Data, mimeType }
        };

        const result = await model.generateContent(['Analyze this document:', documentPart]);
        res.json({ output: result.response.text() });
    } catch (error) {
        res.status(500).json({ error: error.message });
    } finally {
        fs.unlinkSync(req.file.path);
    }
});


// === Endpoint generate dari audio ===
app.post('/generate-from-audio', upload.single('audio'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: "Audio file is required" });
    }

    const filePath = req.file.path;
    const audioBuffer = fs.readFileSync(filePath);
    const base64Audio = audioBuffer.toString('base64');

    try {
        const audioPart = {
            inlineData: { 
                data: base64Audio,
                mimeType: req.file.mimetype 
            }
        };

        const prompt = req.body.prompt || 'Analyze this audio file:';
        const result = await model.generateContent([prompt, audioPart]);
        
        res.json({ output: result.response.text() });
    } catch (error) {
        res.status(500).json({ error: error.message });
    } finally {
        fs.unlinkSync(filePath);
    }
});


// === Jalankan server ===
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Gemini API server running at http://localhost:${PORT}`);
});
