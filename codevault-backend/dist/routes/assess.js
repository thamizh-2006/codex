"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../lib/prisma");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
// GET /api/assess — List assessments
router.get('/', async (req, res) => {
    try {
        const assessments = await prisma_1.prisma.assessment.findMany({
            where: { isPublished: true },
            include: {
                _count: { select: { assessmentProblems: true, results: true } },
            },
            orderBy: { createdAt: 'desc' },
        });
        res.json(assessments);
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to fetch assessments' });
    }
});
// GET /api/assess/:id — Get assessment with problems
router.get('/:id', auth_1.authenticate, async (req, res) => {
    try {
        const id = req.params.id;
        const assessment = await prisma_1.prisma.assessment.findUnique({
            where: { id },
            include: {
                assessmentProblems: {
                    include: {
                        problem: {
                            select: {
                                id: true, title: true, slug: true, difficulty: true,
                                description: true, constraints: true, examples: true,
                                starterCode: true, tags: true,
                            },
                        },
                    },
                    orderBy: { order: 'asc' },
                },
            },
        });
        if (!assessment) {
            res.status(404).json({ error: 'Assessment not found' });
            return;
        }
        // Check if user has completed this assessment
        const userResult = req.userId
            ? await prisma_1.prisma.assessmentResult.findFirst({
                where: { userId: req.userId, assessmentId: assessment.id },
                orderBy: { completedAt: 'desc' },
            })
            : null;
        res.json({ ...assessment, userResult });
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to fetch assessment' });
    }
});
// POST /api/assess/:id/submit — Submit assessment
router.post('/:id/submit', auth_1.authenticate, async (req, res) => {
    try {
        const id = req.params.id;
        const { timeTaken, answers } = req.body;
        const assessment = await prisma_1.prisma.assessment.findUnique({
            where: { id },
            include: { assessmentProblems: true },
        });
        if (!assessment) {
            res.status(404).json({ error: 'Assessment not found' });
            return;
        }
        const totalPoints = assessment.assessmentProblems.reduce((sum, p) => sum + p.points, 0);
        const score = answers.reduce((sum, a) => sum + (a.score || 0), 0);
        const result = await prisma_1.prisma.assessmentResult.create({
            data: {
                userId: req.userId,
                assessmentId: assessment.id,
                score,
                totalPoints,
                timeTaken,
            },
        });
        // Update placement index
        const scorePercent = totalPoints > 0 ? (score / totalPoints) * 100 : 0;
        const user = await prisma_1.prisma.user.findUnique({
            where: { id: req.userId },
            select: { placementIndex: true },
        });
        const newPRI = Math.round((user.placementIndex * 0.7) + (scorePercent * 0.3));
        await prisma_1.prisma.user.update({
            where: { id: req.userId },
            data: { placementIndex: Math.min(100, newPRI) },
        });
        res.json({ result, scorePercent: Math.round(scorePercent) });
    }
    catch (error) {
        res.status(500).json({ error: 'Assessment submission failed' });
    }
});
exports.default = router;
//# sourceMappingURL=assess.js.map