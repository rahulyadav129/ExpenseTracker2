// Validates a pull request against the team's PR format.
// Pure function `validate` is unit-tested; the CLI entry at the bottom reads CI environment variables.
import { pathToFileURL } from 'node:url';

export const REQUIRED_SECTIONS = ['Summary', 'Changes', 'How tested', 'Risks', 'Rollback'];
const KEY = '[A-Z][A-Z0-9]+-[0-9]+';
const MIN_SECTION_LENGTH = 10;

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Removes HTML comments repeatedly, so nested forms like `<!<!-- x -->-- y -->` cannot survive one pass. */
function stripHtmlComments(text) {
  let previous;
  do {
    previous = text;
    text = text.replace(/<!--[\s\S]*?-->/g, '');
  } while (text !== previous);
  // An unterminated comment hides everything after it in HTML, so drop that too.
  return text.replace(/<!--[\s\S]*$/, '');
}

/** Returns the text under a `## heading`, without HTML comments (template hints). */
function sectionText(body, heading) {
  const match = new RegExp(`^##\\s+${escapeRegex(heading)}\\s*$([\\s\\S]*?)(?=^##\\s|(?![\\s\\S]))`, 'im').exec(body);
  if (!match) return null;
  return stripHtmlComments(match[1]).trim();
}

export function validate({ title = '', body = '', branch = '', baseUrl = '' }) {
  const errors = [];
  const base = baseUrl.replace(/\/+$/, '');

  const titleMatch = new RegExp(`^(${KEY}) \\S`).exec(title);
  if (!titleMatch) {
    errors.push(`Title must start with a Jira key and a description, e.g. "ET-123 Add date filter". Got: "${title}"`);
  }
  const key = titleMatch ? titleMatch[1] : null;

  if (key) {
    const branchPattern = new RegExp(`^(feature|bugfix|hotfix)/${escapeRegex(key)}-[a-z0-9][a-z0-9-]*$`);
    if (!branchPattern.test(branch)) {
      errors.push(`Branch must be named "feature/${key}-short-description" (also bugfix/ or hotfix/). Got: "${branch}"`);
    }

    if (!base) {
      errors.push('Repository variable JIRA_BASE_URL is not set (e.g. https://your-site.atlassian.net).');
    } else {
      const expected = `${base}/browse/${key}`;
      const linkPattern = new RegExp(`^Jira:\\s*<?${escapeRegex(expected)}>?\\s*$`, 'im');
      if (!linkPattern.test(body)) {
        errors.push(`Description must contain a line "Jira: ${expected}" (the same key as the title).`);
      }
    }
  }

  for (const heading of REQUIRED_SECTIONS) {
    const text = sectionText(body, heading);
    if (text === null) {
      errors.push(`Missing section "## ${heading}".`);
    } else if (text.length < MIN_SECTION_LENGTH) {
      errors.push(`Section "## ${heading}" is empty or too short (needs at least ${MIN_SECTION_LENGTH} characters of real content).`);
    }
  }

  return { key, errors };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { key, errors } = validate({
    title: process.env.PR_TITLE,
    body: process.env.PR_BODY,
    branch: process.env.PR_BRANCH,
    baseUrl: process.env.JIRA_BASE_URL,
  });

  if (errors.length > 0) {
    console.error('PR format check failed:\n');
    for (const error of errors) console.error(`  - ${error}`);
    console.error('\nSee .github/pull_request_template.md for the required format.');
    process.exit(1);
  }
  console.log(`PR format OK (Jira ${key}).`);
}
