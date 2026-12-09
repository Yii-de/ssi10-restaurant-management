/**
 * Validates the structured AI-USAGE block inside a Pull Request body
 * and prevents accidental leakage of passwords, connection strings, JWTs, or API keys.
 */

const REQUIRED_FIELDS = [
  'ai_tool',
  'phase',
  'purpose',
  'prompt_summary',
  'ai_output',
  'human_evaluation',
  'decision',
  'verification',
  'reflection',
];

const VALID_DECISIONS = new Set(['accepted', 'modified', 'rejected', 'learning only']);

const SECRET_PATTERNS = [
  {
    name: 'PostgreSQL / DB URI with credentials',
    regex: /(?:postgres(?:ql)?:\/\/[^:\s]+:[^@\s]+@)/i,
  },
  {
    name: 'Live JWT Bearer token',
    regex: /\bBearer\s+[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/i,
  },
  {
    name: 'API / GitHub / Google key',
    regex: /\b(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{20,}|AIza[0-9A-Za-z\-_]{20,})\b/,
  },
  {
    name: 'Hardcoded Password/Pwd assignment',
    regex: /(?:Password|Pwd)\s*=\s*(?!<|Demo@123\b|ssi_password_2026\b)[^\s;,'"]{6,}/i,
  },
];

export function extractAiUsageBlock(prBody) {
  const match = prBody.match(/<!--\s*AI-USAGE-START\s*([\s\S]*?)\s*AI-USAGE-END\s*-->/i);
  return match ? match[1].trim() : null;
}

export function parseAiUsageFields(blockText) {
  const fields = {};
  let currentKey = null;

  for (const rawLine of blockText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const kvMatch = line.match(/^([a-z_]+)\s*:\s*(.*)$/i);
    if (kvMatch) {
      currentKey = kvMatch[1].toLowerCase();
      let value = kvMatch[2].trim();
      if (currentKey === 'used_ai') {
        value = value.replace(/\s+#.*$/, '').trim().toLowerCase();
      }
      fields[currentKey] = value;
    } else if (currentKey) {
      fields[currentKey] = `${fields[currentKey]} ${line}`.trim();
    }
  }

  return fields;
}

function isPlaceholder(value) {
  if (!value) return true;
  if (/^<[\s\S]*>$/.test(value)) return true;
  if (value.includes('Ví dụ:') || value.includes('TUYỆT ĐỐI KHÔNG')) return true;
  return false;
}

function runCli() {
  const prBody = process.env.PR_BODY || '';
  const block = extractAiUsageBlock(prBody);

  if (!block) {
    console.error('ERROR: Missing <!-- AI-USAGE-START ... AI-USAGE-END --> block in PR description.');
    console.error('Please copy the AI-USAGE block from .github/PULL_REQUEST_TEMPLATE.md.');
    process.exit(1);
  }

  // Secret scan across the AI-USAGE block
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.regex.test(block)) {
      console.error(`SECURITY ERROR: Potential secret detected in AI-USAGE block (${pattern.name}).`);
      console.error('Remove passwords, DB connection strings, JWTs, or API keys before merging.');
      process.exit(1);
    }
  }

  const fields = parseAiUsageFields(block);
  if (fields.used_ai !== 'true' && fields.used_ai !== 'false') {
    console.error("ERROR: 'used_ai' must be either 'true' or 'false'.");
    process.exit(1);
  }

  if (fields.used_ai === 'false') {
    console.log('AI-Usage Check Passed: PR declared used_ai: false (no AI used).');
    process.exit(0);
  }

  const errors = [];
  for (const key of REQUIRED_FIELDS) {
    const val = (fields[key] || '').trim();
    if (!val || val.length < 3 || isPlaceholder(val)) {
      errors.push(`Field '${key}' is missing, too short, or still contains template placeholder text.`);
    }
  }

  if (fields.decision && !VALID_DECISIONS.has(fields.decision.toLowerCase())) {
    errors.push(
      `Field 'decision' must be one of: Accepted | Modified | Rejected | Learning only (got '${fields.decision}').`
    );
  }

  if (errors.length > 0) {
    console.error('AI-Usage Validation Failed:');
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `AI-Usage Check Passed: tool='${fields.ai_tool}', phase='${fields.phase}', decision='${fields.decision}'.`
  );
}

const isDirectRun =
  process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());

if (isDirectRun) {
  runCli();
}
