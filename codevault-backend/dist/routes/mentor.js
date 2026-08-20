"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../lib/prisma");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
// POST /api/mentor/chat — Send message to AI Mentor
router.post('/chat', auth_1.authenticate, async (req, res) => {
    try {
        const { message, sessionId, context } = req.body;
        if (!message || !sessionId) {
            res.status(400).json({ error: 'Message and sessionId are required' });
            return;
        }
        // Fetch recent chat history for this session
        const history = await prisma_1.prisma.mentorChat.findMany({
            where: { userId: req.userId, sessionId: sessionId },
            orderBy: { createdAt: 'asc' },
            take: 20,
        });
        const formattedHistory = history.map((h) => ({
            role: h.role,
            content: h.content,
        }));
        // Save user message
        await prisma_1.prisma.mentorChat.create({
            data: {
                userId: req.userId,
                sessionId: sessionId,
                role: 'user',
                content: message,
            },
        });
        // Set up SSE for streaming
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('Access-Control-Allow-Origin', process.env.FRONTEND_URL || '*');
        let fullResponse = '';
        try {
            const { streamMentorResponse } = await Promise.resolve().then(() => __importStar(require('../lib/gemini')));
            const stream = await streamMentorResponse(message, formattedHistory, context);
            for await (const chunk of stream) {
                fullResponse += chunk;
                res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
            }
            // Save assistant response
            await prisma_1.prisma.mentorChat.create({
                data: {
                    userId: req.userId,
                    sessionId: sessionId,
                    role: 'model',
                    content: fullResponse,
                },
            });
            res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
            res.end();
        }
        catch (aiError) {
            console.error('AI error:', aiError);
            // Fallback response if AI fails
            const fallback = "I'm having trouble connecting right now. Please try again in a moment. In the meantime, review the problem constraints carefully — they often hint at the optimal approach!";
            res.write(`data: ${JSON.stringify({ chunk: fallback })}\n\n`);
            res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
            res.end();
        }
    }
    catch (error) {
        console.error('Mentor chat error:', error);
        if (!res.headersSent) {
            res.status(500).json({ error: 'Mentor chat failed' });
        }
    }
});
// GET /api/mentor/history/:sessionId — Get chat history for a session
router.get('/history/:sessionId', auth_1.authenticate, async (req, res) => {
    try {
        const sessionId = req.params.sessionId;
        const history = await prisma_1.prisma.mentorChat.findMany({
            where: { userId: req.userId, sessionId },
            orderBy: { createdAt: 'asc' },
        });
        res.json(history);
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to fetch history' });
    }
});
// GET /api/mentor/sessions — List all chat sessions
router.get('/sessions', auth_1.authenticate, async (req, res) => {
    try {
        const sessions = await prisma_1.prisma.mentorChat.groupBy({
            by: ['sessionId'],
            where: { userId: req.userId },
            _max: { createdAt: true },
            _count: { id: true },
            orderBy: { _max: { createdAt: 'desc' } },
            take: 20,
        });
        res.json(sessions);
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to fetch sessions' });
    }
});
exports.default = router;
//# sourceMappingURL=mentor.js.map