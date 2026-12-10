/**
 * Automatically appends a merged PR's AI-USAGE declaration into:
 *  - AI-Usage/01_AI_Tool_Register.md
 *  - AI-Usage/02_AI_Progress_Timeline.md
 *  - AI-Usage/03_Prompt_Log_and_Evaluation.md
 */

import fs from 'node:fs';
import path from 'node:path';
import { extractAiUsageBlock, parseAiUsageFields } from './ai-usage-check.mjs';

const REGISTER_PATH = path.resolve('AI-Usage/01_AI_Tool_Register.md');
const TIMELINE_PATH = path.resolve('AI-Usage/02_AI_Progress_Timeline.md');
const PROMPT_LOG_PATH = path.resolve('AI-Usage/03_Prompt_Log_and_Evaluation.md');

function sanitizeTableCell(text) {
  return String(text || '')
    .replace(/\|/g, '\\/')
    .replace(/\r?\n+/g, ' ')
    .trim();
}

function sanitizeLine(text) {
  return String(text || '')
    .replace(/\r?\n+/g, ' ')
    .trim();
}

function normalizeDecision(raw) {
  const lower = String(raw || '').trim().toLowerCase();
  if (lower === 'accepted') return 'Accepted';
  if (lower === 'modified') return 'Modified';
  if (lower === 'rejected') return 'Rejected';
  if (lower === 'learning only') return 'Learning only';
  return sanitizeLine(raw) || 'Modified';
}

function computeNextAiNumber(registerContent) {
  let max = 0;
  for (const match of registerContent.matchAll(/\bAI-(\d+)\b/g)) {
    const num = Number.parseInt(match[1], 10);
    if (Number.isFinite(num) && num > max) {
      max = num;
    }
  }
  return max + 1;
}

function main() {
  const prBody = process.env.PR_BODY || '';
  const prNumber = (process.env.PR_NUMBER || '').trim();
  const prAuthor = (process.env.PR_AUTHOR || 'unknown').trim();
  const prTitle = (process.env.PR_TITLE || '').trim();
  const mergeSha = (process.env.MERGE_SHA || '').trim();
  const shortSha = mergeSha ? mergeSha.slice(0, 7) : 'merged';
  const mergeDate = (process.env.MERGE_DATE || new Date().toISOString().slice(0, 10))
    .trim()
    .slice(0, 10);
  const changedFilesRaw = (process.env.CHANGED_FILES || '')
    .split(/\r?\n/)
    .map((f) => f.trim())
    .filter(Boolean);

  const block = extractAiUsageBlock(prBody);
  if (!block) {
    console.log('No AI-USAGE block found. Skipping AI-Usage sync.');
    return;
  }

  const fields = parseAiUsageFields(block);
  if (fields.used_ai !== 'true') {
    console.log('PR declared used_ai != true. Skipping AI-Usage sync.');
    return;
  }

  const registerContent = fs.readFileSync(REGISTER_PATH, 'utf8');
  if (prNumber && registerContent.includes(`PR #${prNumber}`)) {
    console.log(`PR #${prNumber} is already logged in AI-Usage. Skipping duplicate entry.`);
    return;
  }

  const nextNum = computeNextAiNumber(registerContent);
  const suffix = String(nextNum).padStart(3, '0');
  const aiId = `AI-${suffix}`;
  const promptId = `PROMPT-${suffix}`;
  const decision = normalizeDecision(fields.decision);

  const tool = sanitizeTableCell(fields.ai_tool);
  const phase = sanitizeTableCell(fields.phase);
  const purpose = sanitizeTableCell(fields.purpose);
  const promptSummary = sanitizeLine(fields.prompt_summary);
  const aiOutput = sanitizeLine(fields.ai_output);
  const humanEval = sanitizeTableCell(fields.human_evaluation);
  const verification = sanitizeTableCell(fields.verification);
  const reflection = sanitizeLine(fields.reflection);

  // 1. Append to 01_AI_Tool_Register.md
  const registerRow =
    `| **${aiId}**<br>${mergeDate} | @${prAuthor} — ${tool} | ${phase}: ${purpose} | \`${promptId}\` — **${decision}** (${humanEval}) | ${verification}; PR #${prNumber} (\`${shortSha}\`) |`;

  const updatedRegister = `${registerContent.trimEnd()}\n${registerRow}\n`;
  fs.writeFileSync(REGISTER_PATH, updatedRegister, 'utf8');

  // 2. Append to 02_AI_Progress_Timeline.md
  const fileListText =
    changedFilesRaw.length > 0
      ? changedFilesRaw
          .slice(0, 8)
          .map((f) => `\`${f}\``)
          .join(', ') + (changedFilesRaw.length > 8 ? ` (+${changedFilesRaw.length - 8} files)` : '')
      : `PR #${prNumber}`;

  const timelineEntry = `
---

## Entry ${aiId} — ${sanitizeLine(prTitle) || purpose} (${mergeDate})
- **Initial state:** ${sanitizeLine(fields.purpose)} (PR #${prNumber} by @${prAuthor}).
- **AI action:** ${sanitizeLine(fields.ai_tool)} (\`${promptId}\`).
- **AI output:** ${aiOutput}
- **Human evaluation:** ${sanitizeLine(fields.human_evaluation)}
- **Decision:** **${decision}**
- **Implementation:** ${fileListText} (PR #${prNumber}, commit \`${shortSha}\`).
- **Verification:** ${sanitizeLine(fields.verification)}
- **Reflection:** ${reflection}
`;

  const timelineContent = fs.readFileSync(TIMELINE_PATH, 'utf8');
  fs.writeFileSync(TIMELINE_PATH, `${timelineContent.trimEnd()}\n${timelineEntry}`, 'utf8');

  // 3. Append to 03_Prompt_Log_and_Evaluation.md
  const promptEntry = `
## ${promptId} (Phase: ${sanitizeLine(fields.phase)} — PR #${prNumber})
- **Prompt Summary:** ${promptSummary}
- **Output Summary:** ${aiOutput}
- **Human Evaluation:** ${sanitizeLine(fields.human_evaluation)} (*Decision: ${decision}*)
`;

  const promptLogContent = fs.readFileSync(PROMPT_LOG_PATH, 'utf8');
  fs.writeFileSync(PROMPT_LOG_PATH, `${promptLogContent.trimEnd()}\n${promptEntry}`, 'utf8');

  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, `AI_ID=${aiId}\n`, 'utf8');
  }

  console.log(`Synced ${aiId} / ${promptId} from PR #${prNumber} (${shortSha}).`);
}

main();
