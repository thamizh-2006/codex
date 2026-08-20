export interface MentorMessage {
    role: 'user' | 'model';
    content: string;
}
export declare function streamMentorResponse(message: string, history: MentorMessage[], context?: {
    problemTitle?: string;
    problemDescription?: string;
    currentCode?: string;
    errorTrace?: string;
    language?: string;
}): Promise<AsyncGenerator<string>>;
export declare function getMentorResponse(message: string, history: MentorMessage[], context?: Parameters<typeof streamMentorResponse>[2]): Promise<string>;
//# sourceMappingURL=gemini.d.ts.map