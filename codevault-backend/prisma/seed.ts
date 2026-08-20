import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding CodeVault database...');

  // Create demo user
  const passwordHash = await bcrypt.hash('password123', 12);
  const demoUser = await prisma.user.upsert({
    where: { email: 'demo@codevault.io' },
    update: {},
    create: {
      name: 'Alex Developer',
      email: 'demo@codevault.io',
      passwordHash,
      role: 'STUDENT',
      streak: 12,
      maxStreak: 15,
      placementIndex: 84.5,
      totalSolved: 42,
      easySolved: 20,
      mediumSolved: 15,
      hardSolved: 5,
      hotsSolved: 2,
      eloRating: 1450,
    },
  });

  console.log('👤 Created demo user:', demoUser.email);

  // ────────────────────────────────────────────────────────────
  // PROBLEMS SEED
  // ────────────────────────────────────────────────────────────
  const problems = [
    {
      title: 'Two Sum',
      slug: 'two-sum',
      difficulty: 'EASY',
      tags: ['Array', 'Hash Table'],
      companies: ['Google', 'Amazon', 'Meta'],
      description: `Given an array of integers \`nums\` and an integer \`target\`, return *indices of the two numbers such that they add up to \`target\`*.

You may assume that each input would have ***exactly one solution***, and you may not use the *same* element twice.

You can return the answer in any order.`,
      constraints: `- \`2 <= nums.length <= 10^4\`
- \`-10^9 <= nums[i] <= 10^9\`
- \`-10^9 <= target <= 10^9\`
- **Only one valid answer exists.**`,
      examples: [
        {
          input: 'nums = [2,7,11,15], target = 9',
          output: '[0, 1]',
          explanation: 'Because nums[0] + nums[1] == 9, we return [0, 1].',
        },
        {
          input: 'nums = [3,2,4], target = 6',
          output: '[1, 2]',
        },
      ],
      testCases: [
        { input: '2 7 11 15\n9', expectedOutput: '0 1' },
        { input: '3 2 4\n6', expectedOutput: '1 2' },
        { input: '3 3\n6', expectedOutput: '0 1' },
      ],
      starterCode: {
        python: `def twoSum(nums, target):\n    # Write your code here\n    pass\n\nif __name__ == '__main__':\n    import sys\n    input_data = sys.stdin.read().split()\n    if input_data:\n        target = int(input_data[-1])\n        nums = [int(x) for x in input_data[:-1]]\n        res = twoSum(nums, target)\n        print(f"{res[0]} {res[1]}")`,
        javascript: `function twoSum(nums, target) {\n    const map = new Map();\n    for (let i = 0; i < nums.length; i++) {\n        const diff = target - nums[i];\n        if (map.has(diff)) return [map.get(diff), i];\n        map.set(nums[i], i);\n    }\n    return [];\n}\n\nconst fs = require('fs');\nconst input = fs.readFileSync('/dev/stdin', 'utf-8').trim().split(/\\s+/);\nif (input.length > 1) {\n    const target = parseInt(input.pop());\n    const nums = input.map(Number);\n    const res = twoSum(nums, target);\n    console.log(\`\${res[0]} \${res[1]}\`);\n}`,
      },
      editorial: `### Approach 1: Hash Map (One-Pass)

Use a hash map to store elements and their indices while iterating.

**Complexity:**
- **Time Complexity:** $O(N)$
- **Space Complexity:** $O(N)$`,
      acceptance: 49.2,
    },
    {
      title: 'Valid Parentheses',
      slug: 'valid-parentheses',
      difficulty: 'EASY',
      tags: ['String', 'Stack'],
      companies: ['Amazon', 'Microsoft', 'Apple'],
      description: `Given a string \`s\` containing just the characters \`'(' \`, \`')'\`, \`'{'\`, \`'}'\`, \`'['\` and \`']'\`, determine if the input string is valid.`,
      constraints: `- \`1 <= s.length <= 10^4\`
- \`s\` consists of parentheses only \`'()[]{}'\`.`,
      examples: [
        { input: 's = "()"', output: 'true' },
        { input: 's = "()[]{}"', output: 'true' },
        { input: 's = "(]"', output: 'false' },
      ],
      testCases: [
        { input: '()', expectedOutput: 'true' },
        { input: '()[]{}', expectedOutput: 'true' },
        { input: '(]', expectedOutput: 'false' },
        { input: '([)]', expectedOutput: 'false' },
        { input: '{[]}', expectedOutput: 'true' },
      ],
      starterCode: {
        python: `def isValid(s: str) -> bool:\n    stack = []\n    mapping = {")": "(", "}": "{", "]": "["}\n    for char in s:\n        if char in mapping:\n            top = stack.pop() if stack else '#'\n            if mapping[char] != top:\n                return False\n        else:\n            stack.append(char)\n    return not stack\n\nif __name__ == '__main__':\n    import sys\n    s = sys.stdin.read().strip()\n    print("true" if isValid(s) else "false")`,
        javascript: `function isValid(s) {\n    const stack = [];\n    const map = { ')': '(', '}': '{', ']': '[' };\n    for (let char of s) {\n        if (map[char]) {\n            if (stack.pop() !== map[char]) return false;\n        } else {\n            stack.push(char);\n        }\n    }\n    return stack.length === 0;\n}\nconst fs = require('fs');\nconst input = fs.readFileSync('/dev/stdin', 'utf-8').trim();\nconsole.log(isValid(input) ? 'true' : 'false');`,
      },
      editorial: `### Approach: Stack

**Algorithm:**
Push opening brackets onto stack. For closing brackets, pop top and match.

**Complexity:**
- **Time Complexity:** $O(N)$
- **Space Complexity:** $O(N)$`,
      acceptance: 40.5,
    },
    {
      title: 'Longest Substring Without Repeating Characters',
      slug: 'longest-substring-without-repeating-characters',
      difficulty: 'MEDIUM',
      tags: ['Hash Table', 'String', 'Sliding Window'],
      companies: ['Amazon', 'Google', 'Bloomberg'],
      description: `Given a string \`s\`, find the length of the **longest substring** without repeating characters.`,
      constraints: `- \`0 <= s.length <= 5 * 10^4\`
- \`s\` consists of English letters, digits, symbols and spaces.`,
      examples: [
        { input: 's = "abcabcbb"', output: '3', explanation: 'The answer is "abc", with the length of 3.' },
        { input: 's = "bbbbb"', output: '1', explanation: 'The answer is "b", with the length of 1.' },
      ],
      testCases: [
        { input: 'abcabcbb', expectedOutput: '3' },
        { input: 'bbbbb', expectedOutput: '1' },
        { input: 'pwwkew', expectedOutput: '3' },
      ],
      starterCode: {
        python: `def lengthOfLongestSubstring(s: str) -> int:\n    char_map = {}\n    left = max_len = 0\n    for right, char in enumerate(s):\n        if char in char_map and char_map[char] >= left:\n            left = char_map[char] + 1\n        char_map[char] = right\n        max_len = max(max_len, right - left + 1)\n    return max_len\n\nif __name__ == '__main__':\n    import sys\n    s = sys.stdin.read().strip()\n    print(lengthOfLongestSubstring(s))`,
        javascript: `function lengthOfLongestSubstring(s) {\n    const map = new Map();\n    let left = 0, maxLen = 0;\n    for (let right = 0; right < s.length; right++) {\n        if (map.has(s[right]) && map.get(s[right]) >= left) {\n            left = map.get(s[right]) + 1;\n        }\n        map.set(s[right], right);\n        maxLen = Math.max(maxLen, right - left + 1);\n    }\n    return maxLen;\n}\nconst fs = require('fs');\nconsole.log(lengthOfLongestSubstring(fs.readFileSync('/dev/stdin', 'utf-8').trim()));`,
      },
      editorial: `### Approach: Sliding Window with Hash Map

**Complexity:**
- **Time Complexity:** $O(N)$
- **Space Complexity:** $O(\min(N, M))$ where $M$ is alphabet size.`,
      acceptance: 33.8,
    },
    {
      title: 'Trapping Rain Water',
      slug: 'trapping-rain-water',
      difficulty: 'HARD',
      tags: ['Array', 'Two Pointers', 'Dynamic Programming', 'Stack'],
      companies: ['Google', 'Amazon', 'Microsoft', 'Meta'],
      description: `Given \`n\` non-negative integers representing an elevation map where the width of each bar is \`1\`, compute how much water it can trap after raining.`,
      constraints: `- \`n == height.length\`
- \`1 <= n <= 2 * 10^4\`
- \`0 <= height[i] <= 10^5\``,
      examples: [
        { input: 'height = [0,1,0,2,1,0,1,3,2,1,2,1]', output: '6' },
      ],
      testCases: [
        { input: '0 1 0 2 1 0 1 3 2 1 2 1', expectedOutput: '6' },
        { input: '4 2 0 3 2 5', expectedOutput: '9' },
      ],
      starterCode: {
        python: `def trap(height: list[int]) -> int:\n    if not height: return 0\n    l, r = 0, len(height) - 1\n    left_max, right_max = height[l], height[r]\n    res = 0\n    while l < r:\n        if left_max < right_max:\n            l += 1\n            left_max = max(left_max, height[l])\n            res += left_max - height[l]\n        else:\n            r -= 1\n            right_max = max(right_max, height[r])\n            res += right_max - height[r]\n    return res\n\nif __name__ == '__main__':\n    import sys\n    nums = [int(x) for x in sys.stdin.read().split()]\n    print(trap(nums))`,
      },
      editorial: `### Approach: Two Pointers

Maintain left and right max heights. Move pointer with smaller max bound.

**Complexity:**
- **Time Complexity:** $O(N)$
- **Space Complexity:** $O(1)$`,
      acceptance: 59.4,
    },
    {
      title: 'Design Distributed Rate Limiter (HOTS)',
      slug: 'design-distributed-rate-limiter',
      difficulty: 'HOTS',
      tags: ['System Design', 'Redis', 'Sliding Window', 'Concurrency'],
      companies: ['Uber', 'Stripe', 'Cloudflare'],
      description: `Implement a high-performance, distributed **Sliding Window Counter** Rate Limiter in Python/JS.

Your implementation must support:
- \`allow_request(user_id: str, limit: int, window_sec: int) -> bool\`
- Handling concurrent requests cleanly
- Minimal memory footprint`,
      constraints: `- Support up to 100,000 req/sec
- Window resolution: 1 second`,
      examples: [
        { input: 'user_1, limit=5, window=60s', output: 'True for first 5, False for 6th' },
      ],
      testCases: [
        { input: 'user1 3 10\nreq req req req', expectedOutput: 'true true true false' },
      ],
      starterCode: {
        python: `import time

class RateLimiter:
    def __init__(self):
        self.users = {}

    def allow_request(self, user_id: str, limit: int, window_sec: int) -> bool:
        now = time.time()
        if user_id not in self.users:
            self.users[user_id] = []
        # Filter timestamps within window
        self.users[user_id] = [t for t in self.users[user_id] if now - t < window_sec]
        if len(self.users[user_id]) < limit:
            self.users[user_id].append(now)
            return True
        return False

if __name__ == '__main__':
    import sys
    lines = sys.stdin.read().strip().split('\\n')
    if lines:
        parts = lines[0].split()
        uid, limit, win = parts[0], int(parts[1]), int(parts[2])
        reqs = lines[1].split() if len(lines) > 1 else ['req']*limit
        rl = RateLimiter()
        res = [str(rl.allow_request(uid, limit, win)).lower() for _ in reqs]
        print(' '.join(res))`,
      },
      editorial: `### System Design Analysis: Sliding Window Log vs Counter

In distributed systems (e.g. AWS API Gateway, Cloudflare), Sliding Window Log uses Redis Sorted Sets (ZSET).

**Complexity:**
- **Time Complexity:** $O(\log N)$ per check in Redis
- **Memory:** $O(N)$ where $N$ is number of timestamps stored per user window.`,
      acceptance: 24.1,
    },
  ];

  for (const p of problems) {
    const data = {
      ...p,
      tags: JSON.stringify(p.tags),
      companies: JSON.stringify(p.companies),
      examples: JSON.stringify(p.examples),
      testCases: JSON.stringify(p.testCases),
      starterCode: JSON.stringify(p.starterCode),
    };
    await prisma.problem.upsert({
      where: { slug: p.slug },
      update: data,
      create: data,
    });
  }
  console.log(`🧩 Seeded ${problems.length} problems`);

  // ────────────────────────────────────────────────────────────
  // LEARNING PATHS SEED
  // ────────────────────────────────────────────────────────────
  const dsaPath = await prisma.learningPath.upsert({
    where: { slug: 'dsa-mastery' },
    update: {},
    create: {
      title: 'Data Structures & Algorithms Mastery',
      slug: 'dsa-mastery',
      domain: 'DSA',
      description: 'Master core data structures, algorithms, and problem-solving patterns from Arrays to Advanced Graph Algorithms.',
      difficulty: 'MEDIUM',
      totalModules: 4,
      modules: {
        create: [
          {
            title: '1. Arrays & Two Pointers Pattern',
            order: 1,
            estimatedMins: 30,
            content: `# Arrays & Two Pointers Pattern

The **Two Pointers** technique is an essential optimization pattern for array/string problems.

## Key Concepts
- **Opposite Direction:** Used in sorted array pair sum (e.g., Two Sum II).
- **Same Direction (Fast & Slow):** Used in cycle detection (Floyd's algorithm) or array partition (Move Zeroes).

### Code Snippet (Python)
\`\`\`python
def two_pointer_pair_sum(arr, target):
    left, right = 0, len(arr) - 1
    while left < right:
        curr = arr[left] + arr[right]
        if curr == target:
            return [left, right]
        elif curr < target:
            left += 1
        else:
            right -= 1
    return []
\`\`\`

## Common Interview Problems
1. Two Sum
2. 3Sum
3. Container With Most Water`,
          },
          {
            title: '2. Sliding Window Technique',
            order: 2,
            estimatedMins: 45,
            content: `# Sliding Window Technique

Used to perform operations on a specific window size of a given array or linked list.

## Fixed vs Dynamic Window
- **Fixed Window:** Maximum sum subarray of size K.
- **Dynamic Window:** Longest substring without repeating characters.

\`\`\`javascript
function slidingWindow(arr, k) {
    let maxSum = 0, windowSum = 0;
    for (let i = 0; i < k; i++) windowSum += arr[i];
    maxSum = windowSum;
    for (let i = k; i < arr.length; i++) {
        windowSum += arr[i] - arr[i - k];
        maxSum = Math.max(maxSum, windowSum);
    }
    return maxSum;
}
\`\`\``,
          },
          {
            title: '3. Hash Maps & Set Lookup Optimization',
            order: 3,
            estimatedMins: 25,
            content: `# Hash Maps & O(1) Lookup Optimization

Hash tables trade space for time complexity, reducing $O(N^2)$ brute-force solutions to $O(N)$.`,
          },
          {
            title: '4. Binary Trees & Recursion Patterns',
            order: 4,
            estimatedMins: 60,
            content: `# Binary Trees & Depth-First Search

Learn Pre-order, In-order, Post-order traversals and BFS level-order traversal patterns.`,
          },
        ],
      },
    },
  });

  const sysDesignPath = await prisma.learningPath.upsert({
    where: { slug: 'system-design-fundamentals' },
    update: {},
    create: {
      title: 'High-Level System Design (HLD)',
      slug: 'system-design-fundamentals',
      domain: 'SYSTEM_DESIGN',
      description: 'Learn scalable architecture: Load Balancers, Caching, Databases (SQL vs NoSQL), Message Queues, and Sharding.',
      difficulty: 'HARD',
      totalModules: 3,
      modules: {
        create: [
          {
            title: '1. Fundamentals of Scalability',
            order: 1,
            estimatedMins: 40,
            content: `# Scaling from 1 to 10 Million Users

## Key Trade-Offs (CAP Theorem)
- **Consistency** vs **Availability** vs **Partition Tolerance**
- Vertical Scaling (Scale Up) vs Horizontal Scaling (Scale Out)`,
          },
          {
            title: '2. Caching Strategies (Redis & Memcached)',
            order: 2,
            estimatedMins: 35,
            content: `# Caching Architecture

Cache-Aside, Write-Through, Write-Back, and Write-Around caching patterns.`,
          },
          {
            title: '3. Database Partitioning & Sharding',
            order: 3,
            estimatedMins: 50,
            content: `# Horizontal Database Sharding

Consistent Hashing, Sharding Keys, and handling Hot Keys in production.`,
          },
        ],
      },
    },
  });

  console.log('📚 Seeded learning paths:', dsaPath.title, ',', sysDesignPath.title);

  // ────────────────────────────────────────────────────────────
  // ASSESSMENTS SEED
  // ────────────────────────────────────────────────────────────
  const assessment = await prisma.assessment.upsert({
    where: { id: 'mock-google-sde-1' },
    update: {},
    create: {
      id: 'mock-google-sde-1',
      title: 'Google SDE-1 Assessment Simulation',
      company: 'Google',
      duration: 60,
      difficulty: 'MEDIUM',
      description: 'A realistic 60-minute technical assessment matching Google hiring screen format.',
      assessmentProblems: {
        create: [
          {
            order: 1,
            points: 50,
            problem: { connect: { slug: 'two-sum' } },
          },
          {
            order: 2,
            points: 50,
            problem: { connect: { slug: 'longest-substring-without-repeating-characters' } },
          },
        ],
      },
    },
  });

  console.log('🎯 Seeded assessment:', assessment.title);
  console.log('✅ Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
