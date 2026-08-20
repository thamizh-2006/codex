"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.streamMentorResponse = streamMentorResponse;
exports.getMentorResponse = getMentorResponse;
const generative_ai_1 = require("@google/generative-ai");
const genAI = new generative_ai_1.GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
const SOCRATIC_SYSTEM_PROMPT = `You are CodeVault's AI Coding Mentor — a world-class Socratic tutor for computer science students preparing for technical interviews.

CORE RULES:
1. NEVER reveal direct solution code for the problem the student is trying to solve. This is your #1 rule.
2. Instead, guide through questions, analogies, and incremental hints.
3. When a student is stuck, give 1 hint at a time, not multiple at once.
4. Analyze errors and explain them in plain English, pointing to root cause.
5. Suggest improvements to existing code (naming, efficiency, edge cases) without rewriting it.
6. Use Socratic questioning: "What would happen if the input was empty?", "Have you considered the time complexity?"
7. Keep responses concise — 3-6 sentences max per message.
8. Use code snippets only to demonstrate concepts, NOT to solve the problem.
9. Be encouraging and professional. Celebrate progress.

HINT STRUCTURE (when asked for a hint):
- Hint Level 1: Conceptual direction ("Think about which data structure has O(1) lookup...")
- Hint Level 2: Approach clarification ("Consider using a hash map where the key is...")
- Hint Level 3: Near-solution guidance ("Try iterating through the array and for each element...")

ERROR ANALYSIS FORMAT:
- What the error means in plain English
- The likely root cause
- 1-2 questions to help student find the fix themselves

Always end with a question to keep the student thinking.`;
async function streamMentorResponse(message, history, context) {
    const model = genAI.getGenerativeModel({
        model: 'gemini-1.5-flash',
        systemInstruction: SOCRATIC_SYSTEM_PROMPT,
        safetySettings: [
            {
                category: generative_ai_1.HarmCategory.HARM_CATEGORY_HARASSMENT,
                threshold: generative_ai_1.HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
            },
        ],
    });
    // Build context-enhanced message
    let enhancedMessage = message;
    if (context) {
        const parts = [];
        if (context.problemTitle)
            parts.push(`[Problem: ${context.problemTitle}]`);
        if (context.language)
            parts.push(`[Language: ${context.language}]`);
        if (context.currentCode)
            parts.push(`[Current Code:\n\`\`\`\n${context.currentCode}\n\`\`\`]`);
        if (context.errorTrace)
            parts.push(`[Error:\n\`\`\`\n${context.errorTrace}\n\`\`\`]`);
        if (parts.length > 0) {
            enhancedMessage = `${parts.join('\n')}\n\nStudent says: ${message}`;
        }
    }
    const chat = model.startChat({
        history: history.map(h => ({
            role: h.role,
            parts: [{ text: h.content }],
        })),
    });
    const result = await chat.sendMessageStream(enhancedMessage);
    return (async function* () {
        for await (const chunk of result.stream) {
            const text = chunk.text();
            if (text)
                yield text;
        }
    })();
}
async function getMentorResponse(message, history, context) {
    const stream = await streamMentorResponse(message, history, context);
    let response = '';
    for await (const chunk of stream) {
        response += chunk;
    }
    return response;
}
//# sourceMappingURL=gemini.js.map