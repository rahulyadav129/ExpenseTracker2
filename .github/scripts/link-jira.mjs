// Adds (or updates) a remote link from a Jira ticket to this pull request.
// Idempotent: Jira treats the same globalId as the same link, so re-runs never create duplicates.
const { JIRA_BASE_URL, JIRA_USER_EMAIL, JIRA_API_TOKEN, PR_TITLE, PR_URL, PR_NUMBER, REPO } = process.env;

const key = /^([A-Z][A-Z0-9]+-[0-9]+) /.exec(PR_TITLE ?? '')?.[1];
if (!key) {
  console.error('No Jira key found in the PR title; nothing to link.');
  process.exit(1);
}

const base = JIRA_BASE_URL.replace(/\/+$/, '');
const auth = Buffer.from(`${JIRA_USER_EMAIL}:${JIRA_API_TOKEN}`).toString('base64');

const response = await fetch(`${base}/rest/api/3/issue/${key}/remotelink`, {
  method: 'POST',
  headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json', Accept: 'application/json' },
  body: JSON.stringify({
    globalId: `github-pr:${REPO}#${PR_NUMBER}`,
    relationship: 'implemented in',
    object: {
      url: PR_URL,
      title: `PR #${PR_NUMBER}: ${PR_TITLE}`,
      icon: { url16x16: 'https://github.com/favicon.ico', title: 'GitHub' },
    },
  }),
});

if (!response.ok) {
  console.error(`Jira returned ${response.status} ${response.statusText} for ${key}.`);
  process.exit(1);
}
console.log(`Linked ${PR_URL} to ${key}.`);
