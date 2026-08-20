export interface ExecutionResult {
    stdout: string;
    stderr: string;
    compileOutput: string;
    exitCode: number;
    runtime: number;
    memory: number;
}
export declare function executeCode(language: string, code: string, stdin?: string): Promise<ExecutionResult>;
export declare function getSupportedLanguages(): Promise<string[]>;
//# sourceMappingURL=piston.d.ts.map