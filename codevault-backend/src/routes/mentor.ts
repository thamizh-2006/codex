import { Router, Response } from 'express';
import { prisma } from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';
import { getMentorResponse, MentorMessage } from '../lib/gemini';

const router = Router();

// POST /api/mentor/chat — Send message to AI Mentor
router.post('/chat', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { message, sessionId, context } = req.body;

    if (!message || !sessionId) {
      res.status(400).json({ error: 'Message and sessionId are required' });
      return;
    }

    // Fetch recent chat history for this session
    const history = await prisma.mentorChat.findMany({
      where: { userId: req.userId!, sessionId: sessionId as string },
      orderBy: { createdAt: 'asc' },
      take: 20,
    });

    const formattedHistory: MentorMessage[] = history.map((h: any) => ({
      role: h.role as 'user' | 'model',
      content: h.content,
    }));

    // Save user message
    await prisma.mentorChat.create({
      data: {
        userId: req.userId!,
        sessionId: sessionId as string,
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
      const { streamMentorResponse } = await import('../lib/gemini');
      const stream = await streamMentorResponse(message, formattedHistory, context);

      for await (const chunk of stream) {
        fullResponse += chunk;
        res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
      }

      // Save assistant response
      await prisma.mentorChat.create({
        data: {
          userId: req.userId!,
          sessionId: sessionId as string,
          role: 'model',
          content: fullResponse,
        },
      });

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (aiError: any) {
      console.error('AI error:', aiError);

      // Fallback response if AI fails
      const fallback = "I'm having trouble connecting right now. Please try again in a moment. In the meantime, review the problem constraints carefully — they often hint at the optimal approach!";
      res.write(`data: ${JSON.stringify({ chunk: fallback })}\n\n`);
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    }
  } catch (error) {
    console.error('Mentor chat error:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Mentor chat failed' });
    }
  }
});

// GET /api/mentor/history/:sessionId — Get chat history for a session
router.get('/history/:sessionId', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const sessionId = req.params.sessionId as string;
    const history = await prisma.mentorChat.findMany({
      where: { userId: req.userId!, sessionId },
      orderBy: { createdAt: 'asc' },
    });
    res.json(history);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

// GET /api/mentor/sessions — List all chat sessions
router.get('/sessions', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const sessions = await prisma.mentorChat.groupBy({
      by: ['sessionId'],
      where: { userId: req.userId! },
      _max: { createdAt: true },
      _count: { id: true },
      orderBy: { _max: { createdAt: 'desc' } },
      take: 20,
    });
    res.json(sessions);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch sessions' });
  }
});

export default router;
