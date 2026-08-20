import axios from 'axios';

const PISTON_URL = process.env.PISTON_API_URL || 'https://emkc.org/api/v2/piston';

// Map common language names to Piston runtime names
const LANGUAGE_MAP: Record<string, { language: string; version: string }> = {
  python: { language: 'python', version: '3.10.0' },
  python3: { language: 'python', version: '3.10.0' },
  javascript: { language: 'javascript', version: '18.15.0' },
  js: { language: 'javascript', version: '18.15.0' },
  typescript: { language: 'typescript', version: '5.0.3' },
  ts: { language: 'typescript', version: '5.0.3' },
  java: { language: 'java', version: '15.0.2' },
  cpp: { language: 'c++', version: '10.2.0' },
  'c++': { language: 'c++', version: '10.2.0' },
  c: { language: 'c', version: '10.2.0' },
  go: { language: 'go', version: '1.16.2' },
  rust: { language: 'rust', version: '1.50.0' },
  ruby: { language: 'ruby', version: '3.0.1' },
  kotlin: { language: 'kotlin', version: '1.6.21' },
  swift: { language: 'swift', version: '5.3.3' },
  php: { language: 'php', version: '8.2.3' },
  csharp: { language: 'csharp', version: '6.12.0' },
  'c#': { language: 'csharp', version: '6.12.0' },
  r: { language: 'r', version: '4.1.1' },
  bash: { language: 'bash', version: '5.2.0' },
};

export interface ExecutionResult {
  stdout: string;
  stderr: string;
  compileOutput: string;
  exitCode: number;
  runtime: number; // ms
  memory: number; // KB (estimated)
}

export async function executeCode(
  language: string,
  code: string,
  stdin: string = ''
): Promise<ExecutionResult> {
  const langConfig = LANGUAGE_MAP[language.toLowerCase()];
  if (!langConfig) {
    throw new Error(`Language '${language}' is not supported`);
  }

  const startTime = Date.now();

  try {
    const response = await axios.post(
      `${PISTON_URL}/execute`,
      {
        language: langConfig.language,
        version: langConfig.version,
        files: [{ name: 'main', content: code }],
        stdin,
        run_timeout: 10000, // 10 second timeout
        compile_timeout: 15000,
        run_memory_limit: 256 * 1024 * 1024, // 256 MB
      },
      { timeout: 30000 }
    );

    const runtime = Date.now() - startTime;
    const { run, compile } = response.data;

    return {
      stdout: run?.stdout || '',
      stderr: run?.stderr || '',
      compileOutput: compile?.output || compile?.stderr || '',
      exitCode: run?.code ?? 0,
      runtime,
      memory: 0, // Piston doesn't expose memory
    };
  } catch (error: any) {
    throw new Error(
      error.response?.data?.message || error.message || 'Code execution failed'
    );
  }
}

export async function getSupportedLanguages(): Promise<string[]> {
  try {
    const response = await axios.get(`${PISTON_URL}/runtimes`);
    return response.data.map((r: any) => r.language);
  } catch {
    return Object.keys(LANGUAGE_MAP);
  }
}
