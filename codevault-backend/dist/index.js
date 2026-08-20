"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const morgan_1 = __importDefault(require("morgan"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const auth_1 = __importDefault(require("./routes/auth"));
const problems_1 = __importDefault(require("./routes/problems"));
const mentor_1 = __importDefault(require("./routes/mentor"));
const profile_1 = __importDefault(require("./routes/profile"));
const learn_1 = __importDefault(require("./routes/learn"));
const assess_1 = __importDefault(require("./routes/assess"));
const app = (0, express_1.default)();
const PORT = process.env.PORT || 5000;
// ── Security Middleware ──────────────────────────────────────
app.use((0, helmet_1.default)());
app.use((0, cors_1.default)({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));
// ── Rate Limiting ────────────────────────────────────────────
const limiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 200,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later' },
});
const executionLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 1000, // 1 minute
    max: 30,
    message: { error: 'Code execution rate limit exceeded' },
});
app.use(limiter);
app.use((0, morgan_1.default)('dev'));
app.use(express_1.default.json({ limit: '2mb' }));
app.use(express_1.default.urlencoded({ extended: true }));
// ── Routes ───────────────────────────────────────────────────
app.use('/api/auth', auth_1.default);
app.use('/api/problems', problems_1.default);
app.use('/api/mentor', mentor_1.default);
app.use('/api/profile', profile_1.default);
app.use('/api/learn', learn_1.default);
app.use('/api/assess', assess_1.default);
// ── Health Check ─────────────────────────────────────────────
app.get('/health', (_, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});
// ── 404 Handler ──────────────────────────────────────────────
app.use('*', (_, res) => {
    res.status(404).json({ error: 'Route not found' });
});
// ── Global Error Handler ─────────────────────────────────────
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(err.status || 500).json({
        error: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
    });
});
app.listen(PORT, () => {
    console.log(`
╔══════════════════════════════════════╗
║     CodeVault Backend API Server     ║
║     http://localhost:${PORT}           ║
╚══════════════════════════════════════╝
  `);
});
exports.default = app;
//# sourceMappingURL=index.js.map