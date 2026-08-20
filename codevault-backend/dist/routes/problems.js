"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../lib/prisma");
const auth_1 = require("../middleware/auth");
const piston_1 = require("../lib/piston");
const router = (0, express_1.Router)();
// GET /api/problems — List problems with filters
router.get('/', async (req, res) => {
    try {
        const { difficulty, tag, company, search, page = '1', limit = '20', } = req.query;
        const pageNum = parseInt(page);
        const limitNum = Math.min(parseInt(limit), 100);
        const skip = (pageNum - 1) * limitNum;
        const where = { isPublished: true };
        if (difficulty)
            where.difficulty = difficulty.toUpperCase();
        if (tag)
            where.tags = { has: tag };
        if (company)
            where.companies = { has: company };
        if (search) {
            where.OR = [
                { title: { contains: search, mode: 'insensitive' } },
                { tags: { has: search } },
            ];
        }
        const [problems, total] = await Promise.all([
            prisma_1.prisma.problem.findMany({
                where,
                skip,
                take: limitNum,
                select: {
                    id: true, title: true, slug: true, difficulty: true,
                    tags: true, companies: true, acceptance: true,
                    _count: { select: { submissions: true } },
                },
                orderBy: { createdAt: 'asc' },
            }),
            prisma_1.prisma.problem.count({ where }),
        ]);
        res.json({
            problems,
            pagination: {
                page: pageNum,
                limit: limitNum,
                total,
                totalPages: Math.ceil(total / limitNum),
            },
        });
    }
    catch (error) {
        console.error('Problems list error:', error);
        res.status(500).json({ error: 'Failed to fetch problems' });
    }
});
// GET /api/problems/:slug — Get single problem
router.get('/:slug', auth_1.authenticate, async (req, res) => {
    try {
        const slug = req.params.slug;
        const problem = await prisma_1.prisma.problem.findUnique({
            where: { slug },
            select: {
                id: true, title: true, slug: true, difficulty: true,
                tags: true, companies: true, description: true,
                constraints: true, examples: true, starterCode: true,
                editorial: true, videoUrl: true, acceptance: true,
            },
        });
        if (!problem) {
            res.status(404).json({ error: 'Problem not found' });
            return;
        }
        // Check if user has solved this problem
        let userStatus = null;
        if (req.userId) {
            const submission = await prisma_1.prisma.submission.findFirst({
                where: {
                    userId: req.userId,
                    problemId: problem.id,
                    status: 'ACCEPTED',
                },
                orderBy: { createdAt: 'desc' },
            });
            userStatus = submission ? 'ACCEPTED' : 'ATTEMPTED';
        }
        res.json({ ...problem, userStatus });
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to fetch problem' });
    }
});
// POST /api/problems/:slug/run — Run against sample test cases
router.post('/:slug/run', auth_1.authenticate, async (req, res) => {
    try {
        const slug = req.params.slug;
        const { code, language, customInput } = req.body;
        if (!code || !language) {
            res.status(400).json({ error: 'Code and language are required' });
            return;
        }
        const problem = await prisma_1.prisma.problem.findUnique({
            where: { slug },
            select: { examples: true },
        });
        if (!problem) {
            res.status(404).json({ error: 'Problem not found' });
            return;
        }
        const examples = problem.examples;
        const stdin = customInput || (examples[0]?.input ?? '');
        const result = await (0, piston_1.executeCode)(language, code, stdin);
        res.json({
            stdout: result.stdout,
            stderr: result.stderr || result.compileOutput,
            runtime: result.runtime,
            exitCode: result.exitCode,
        });
    }
    catch (error) {
        res.status(500).json({ error: error.message || 'Execution failed' });
    }
});
// POST /api/problems/:slug/submit — Submit against hidden test cases
router.post('/:slug/submit', auth_1.authenticate, async (req, res) => {
    try {
        const slug = req.params.slug;
        const { code, language } = req.body;
        if (!code || !language) {
            res.status(400).json({ error: 'Code and language are required' });
            return;
        }
        const problem = await prisma_1.prisma.problem.findUnique({
            where: { slug },
        });
        if (!problem) {
            res.status(404).json({ error: 'Problem not found' });
            return;
        }
        const testCases = problem.testCases;
        let passed = 0;
        let finalStatus = 'ACCEPTED';
        let errorMsg = '';
        let totalRuntime = 0;
        const results = [];
        for (const tc of testCases) {
            const result = await (0, piston_1.executeCode)(language, code, tc.input);
            totalRuntime += result.runtime;
            if (result.compileOutput && result.exitCode !== 0) {
                finalStatus = 'COMPILE_ERROR';
                errorMsg = result.compileOutput;
                break;
            }
            if (result.exitCode !== 0) {
                finalStatus = 'RUNTIME_ERROR';
                errorMsg = result.stderr;
                break;
            }
            if (result.runtime > 5000) {
                finalStatus = 'TIME_LIMIT_EXCEEDED';
                break;
            }
            const got = result.stdout.trim();
            const expected = tc.expectedOutput.trim();
            const tcPassed = got === expected;
            results.push({ passed: tcPassed, input: tc.input, expected, got });
            if (tcPassed) {
                passed++;
            }
            else {
                finalStatus = 'WRONG_ANSWER';
            }
        }
        const avgRuntime = testCases.length > 0 ? Math.round(totalRuntime / testCases.length) : 0;
        // Create submission record
        const submission = await prisma_1.prisma.submission.create({
            data: {
                userId: req.userId,
                problemId: problem.id,
                language,
                code,
                status: finalStatus,
                runtime: avgRuntime,
                testsPassed: passed,
                testsTotal: testCases.length,
                errorMsg: errorMsg || null,
            },
        });
        // Update user stats if accepted
        if (finalStatus === 'ACCEPTED') {
            const difficultyMap = {
                EASY: 'easySolved',
                MEDIUM: 'mediumSolved',
                HARD: 'hardSolved',
                HOTS: 'hotsSolved',
            };
            const difficultyField = difficultyMap[problem.difficulty] || 'easySolved';
            // Check if first time solving
            const prevAccepted = await prisma_1.prisma.submission.count({
                where: {
                    userId: req.userId,
                    problemId: problem.id,
                    status: 'ACCEPTED',
                    id: { not: submission.id },
                },
            });
            if (prevAccepted === 0) {
                await prisma_1.prisma.user.update({
                    where: { id: req.userId },
                    data: {
                        totalSolved: { increment: 1 },
                        [difficultyField]: { increment: 1 },
                    },
                });
            }
            // Update activity log for streak
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            await prisma_1.prisma.activityLog.upsert({
                where: { userId_date: { userId: req.userId, date: today } },
                update: { count: { increment: 1 } },
                create: { userId: req.userId, date: today, count: 1 },
            });
            // Update problem acceptance rate
            const totalAttempts = await prisma_1.prisma.submission.count({ where: { problemId: problem.id } });
            const totalAccepted = await prisma_1.prisma.submission.count({
                where: { problemId: problem.id, status: 'ACCEPTED' },
            });
            await prisma_1.prisma.problem.update({
                where: { id: problem.id },
                data: {
                    acceptance: Math.round((totalAccepted / totalAttempts) * 100),
                    totalAttempts,
                },
            });
        }
        res.json({
            submissionId: submission.id,
            status: finalStatus,
            testsPassed: passed,
            testsTotal: testCases.length,
            runtime: avgRuntime,
            errorMsg: finalStatus !== 'ACCEPTED' ? errorMsg : null,
            results: finalStatus === 'WRONG_ANSWER' ? results.slice(0, 3) : [],
        });
    }
    catch (error) {
        console.error('Submit error:', error);
        res.status(500).json({ error: error.message || 'Submission failed' });
    }
});
exports.default = router;
//# sourceMappingURL=problems.js.map