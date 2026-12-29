// Generic PR format check. Pure `validate` is unit-tested; the CLI entry reads CI environment variables.
// Config (all optional): KEY_PATTERN, TRACKER_BASE_URL (empty = skip the ticket-link line), PR_SECTIONS (comma list).
import { pathToFileURL } from 'node:url';

export const DEFAULT_SECTIONS = ['Summary', 'Changes', 'How tested', 'Risks', 'Rollback'];
export const DEFAULT_KEY_PATTERN = '[A-Z][A-Z0-9]+-[0-9]+';
const MIN_SECTION_LENGTH = 10;

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Removes HTML comments repeatedly, so nested forms like `<!<!-- x -->-- y -->` cannot survive one pass. */
function stripHtmlComments(text) {
  let previous;
  do {
    previous = text;
    text = text.replace(/<!--[\s\S]*?-->/g, '');
  } while (text !== previous);
  return text.replace(/<!--[\s\S]*$/, '');
}

/** Returns the text under a `## heading`, without HTML comments (template hints). */
function sectionText(body, heading) {
  const match = new RegExp(`^##\\s+${escapeRegex(heading)}\\s*$([\\s\\S]*?)(?=^##\\s|(?![\\s\\S]))`, 'im').exec(body);
  if (!match) return null;
  return stripHtmlComments(match[1]).trim();
}

export function validate({
  title = '', body = '', branch = '', baseUrl = '',
  keyPattern = DEFAULT_KEY_PATTERN, sections = DEFAULT_SECTIONS,
}) {
  const errors = [];
  const base = baseUrl.replace(/\/+$/, '');

  const titleMatch = new RegExp(`^(${keyPattern}) \\S`).exec(title);
  if (!titleMatch) {
    errors.push(`Title must start with a ticket key and a description, e.g. "ABC-123 Add date filter". Got: "${title}"`);
  }
  const key = titleMatch ? titleMatch[1] : null;

  if (key) {
    const branchPattern = new RegExp(`^(feature|bugfix|hotfix)/${escapeRegex(key)}-[a-z0-9][a-z0-9-]*$`);
    if (!branchPattern.test(branch)) {
      errors.push(`Branch must be named "feature/${key}-short-description" (also bugfix/ or hotfix/). Got: "${branch}"`);
    }

    if (base) {
      const expected = `${base}/browse/${key}`;
      const linkPattern = new RegExp(`^Jira:\\s*<?${escapeRegex(expected)}>?\\s*$`, 'im');
      if (!linkPattern.test(body)) {
        errors.push(`Description must contain a line "Jira: ${expected}" (the same key as the title).`);
      }
    }
  }

  for (const heading of sections) {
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
    baseUrl: process.env.TRACKER_BASE_URL ?? '',
    keyPattern: process.env.KEY_PATTERN || DEFAULT_KEY_PATTERN,
    sections: process.env.PR_SECTIONS ? process.env.PR_SECTIONS.split(',').map((s) => s.trim()) : DEFAULT_SECTIONS,
  });

  if (errors.length > 0) {
    console.error('PR format check failed:\n');
    for (const error of errors) console.error(`  - ${error}`);
    console.error('\nSee the PR template for the required format.');
    process.exit(1);
  }
  console.log(`PR format OK (${key}).`);
}
