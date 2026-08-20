import { Router, Response } from 'express';
import { prisma } from '../lib/prisma';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();

// GET /api/learn — List all learning paths
router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { domain, difficulty } = req.query as Record<string, string>;

    const where: any = { isPublished: true };
    if (domain) where.domain = domain.toUpperCase();
    if (difficulty) where.difficulty = difficulty.toUpperCase();

    const paths = await prisma.learningPath.findMany({
      where,
      include: {
        badge: { select: { name: true, icon: true } },
        _count: { select: { modules: true, enrollments: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    res.json(paths);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch learning paths' });
  }
});

// GET /api/learn/:slug — Get a single learning path with modules
router.get('/:slug', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const slug = req.params.slug as string;
    const path = await prisma.learningPath.findUnique({
      where: { slug },
      include: {
        modules: { orderBy: { order: 'asc' } },
        badge: true,
      },
    });

    if (!path) {
      res.status(404).json({ error: 'Learning path not found' });
      return;
    }

    // Get enrollment status
    let enrollment = null;
    let moduleProgress: Record<string, boolean> = {};

    if (req.userId) {
      enrollment = await prisma.enrollment.findUnique({
        where: { userId_learningPathId: { userId: req.userId!, learningPathId: path.id } },
        include: { moduleProgress: true },
      });

      if (enrollment) {
        moduleProgress = Object.fromEntries(
          enrollment.moduleProgress.map((mp: any) => [mp.moduleId, mp.completed])
        );
      }
    }

    res.json({ ...path, enrollment, moduleProgress });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch learning path' });
  }
});

// POST /api/learn/:slug/enroll — Enroll in a learning path
router.post('/:slug/enroll', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const slug = req.params.slug as string;
    const path = await prisma.learningPath.findUnique({ where: { slug } });
    if (!path) {
      res.status(404).json({ error: 'Learning path not found' });
      return;
    }

    const enrollment = await prisma.enrollment.upsert({
      where: { userId_learningPathId: { userId: req.userId!, learningPathId: path.id } },
      update: {},
      create: { userId: req.userId!, learningPathId: path.id },
    });

    res.json(enrollment);
  } catch (error) {
    res.status(500).json({ error: 'Enrollment failed' });
  }
});

// PATCH /api/learn/:slug/modules/:moduleId/complete — Mark module complete
router.patch('/:slug/modules/:moduleId/complete', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const slug = req.params.slug as string;
    const moduleId = req.params.moduleId as string;

    const path = await prisma.learningPath.findUnique({ where: { slug } });
    if (!path) {
      res.status(404).json({ error: 'Learning path not found' });
      return;
    }

    const enrollment = await prisma.enrollment.findUnique({
      where: { userId_learningPathId: { userId: req.userId!, learningPathId: path.id } },
    });

    if (!enrollment) {
      res.status(403).json({ error: 'Not enrolled' });
      return;
    }

    await prisma.moduleProgress.upsert({
      where: { enrollmentId_moduleId: { enrollmentId: enrollment.id, moduleId } },
      update: { completed: true, completedAt: new Date() },
      create: {
        enrollmentId: enrollment.id,
        moduleId,
        completed: true,
        completedAt: new Date(),
      },
    });

    // Check if all modules complete
    const totalModules = await prisma.module.count({ where: { learningPathId: path.id } });
    const completedModules = await prisma.moduleProgress.count({
      where: { enrollmentId: enrollment.id, completed: true },
    });

    const isCompleted = completedModules >= totalModules;

    await prisma.enrollment.update({
      where: { id: enrollment.id },
      data: {
        completedModules,
        isCompleted,
        completedAt: isCompleted ? new Date() : null,
      },
    });

    res.json({ completedModules, totalModules, isCompleted });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update progress' });
  }
});

export default router;
