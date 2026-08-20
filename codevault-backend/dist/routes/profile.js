"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../lib/prisma");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
// GET /api/profile/:userId — Get user profile with full stats
router.get('/:userId', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.params.userId;
        const user = await prisma_1.prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true, name: true, email: true, image: true, role: true,
                streak: true, maxStreak: true, placementIndex: true,
                totalSolved: true, easySolved: true, mediumSolved: true,
                hardSolved: true, hotsSolved: true, eloRating: true,
                createdAt: true,
                userBadges: {
                    include: { badge: true },
                    orderBy: { earnedAt: 'desc' },
                },
                enrollments: {
                    include: { learningPath: { select: { title: true, slug: true, domain: true } } },
                    orderBy: { enrolledAt: 'desc' },
                },
            },
        });
        if (!user) {
            res.status(404).json({ error: 'User not found' });
            return;
        }
        // Only return email/private data if viewing own profile or admin
        const isSelf = req.userId === userId;
        const isAdmin = req.userRole === 'ADMIN';
        if (!isSelf && !isAdmin) {
            const { email: _, ...publicUser } = user;
            res.json(publicUser);
            return;
        }
        res.json(user);
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to fetch profile' });
    }
});
// GET /api/profile/:userId/activity — Activity heatmap data
router.get('/:userId/activity', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.params.userId;
        const year = parseInt(req.query.year) || new Date().getFullYear();
        const startDate = new Date(`${year}-01-01`);
        const endDate = new Date(`${year}-12-31`);
        const activity = await prisma_1.prisma.activityLog.findMany({
            where: {
                userId,
                date: { gte: startDate, lte: endDate },
            },
            orderBy: { date: 'asc' },
        });
        res.json(activity.map((a) => ({ date: a.date, count: a.count })));
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to fetch activity' });
    }
});
// GET /api/profile/:userId/submissions — Recent submissions
router.get('/:userId/submissions', auth_1.authenticate, async (req, res) => {
    try {
        const userId = req.params.userId;
        const page = parseInt(req.query.page) || 1;
        const limit = 10;
        const submissions = await prisma_1.prisma.submission.findMany({
            where: { userId },
            include: {
                problem: { select: { title: true, slug: true, difficulty: true } },
            },
            orderBy: { createdAt: 'desc' },
            skip: (page - 1) * limit,
            take: limit,
        });
        const total = await prisma_1.prisma.submission.count({ where: { userId } });
        res.json({ submissions, total, page, totalPages: Math.ceil(total / limit) });
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to fetch submissions' });
    }
});
// PATCH /api/profile/me — Update own profile
router.patch('/me', auth_1.authenticate, async (req, res) => {
    try {
        const { name, image } = req.body;
        const user = await prisma_1.prisma.user.update({
            where: { id: req.userId },
            data: { name, image },
            select: { id: true, name: true, email: true, image: true },
        });
        res.json(user);
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to update profile' });
    }
});
exports.default = router;
//# sourceMappingURL=profile.js.map