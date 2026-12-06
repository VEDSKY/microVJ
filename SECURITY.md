# Security Policy

MicroVJ is a static, client-side application: there is no backend, no
database, and video files never leave the browser. That removes a lot of
attack surface — but imported project files, the projector/operator message
bridge and the build scripts are still worth reviewing.

## Supported versions

Only the latest commit on `main` is supported. There are no LTS branches.

## Reporting a vulnerability

**Please do not open a public issue for a security problem.**

- Preferred: GitHub **Security → Report a vulnerability** (private
  vulnerability reporting is enabled for this repository).
- Alternatively, contact the maintainer through the address on the GitHub
  profile.

Please include:

- what the issue is and its impact (code execution, data exposure, UI
  spoofing, denial of service, …);
- steps to reproduce, ideally a minimal `.vjproj` file, video file name or
  console snippet;
- browser and OS version.

We aim to acknowledge reports within 7 days, agree on a disclosure timeline
(usually 90 days) and credit reporters unless they prefer otherwise. There is
no bug bounty.

## In scope

- Cross-site scripting / HTML injection through imported projects
  (`.vjproj`), pad names, file names, MIDI device names or command-line
  input.
- Unsafe parsing of `localStorage` / project JSON that leads to code
  execution or prototype pollution.
- Message spoofing or privilege bypass between the operator console and the
  projector over `BroadcastChannel`.
- Vulnerabilities in the build scripts (`build.mjs`, `verify-dist.mjs`) or in
  the CI workflow that could modify the build output or leak secrets.
- Committed secrets or credentials.

## Out of scope

- Anything that requires a compromised browser, OS or MIDI driver.
- Local denial of service from intentionally huge media files or enormous
  pad configurations.
- Missing HTTP security headers on third-party hosting — the shipped
  `.htaccess` is a baseline (`nosniff`, referrer policy, MIME types); improve
  it for your own server.
- Bugs that only affect browsers without the required APIs (Web MIDI,
  BroadcastChannel, Canvas filters).

## How the repository is hardened

- `main` is protected by a ruleset: changes only via pull requests with an
  approval, green CI (`build`), resolved conversations and a fresh approval
  after the last push; force pushes and deletions are blocked, and the rules
  apply to administrators too.
- GitHub Actions run with a read-only `GITHUB_TOKEN`, external pull-request
  workflows require maintainer approval, only GitHub-owned actions are
  allowed and they must be pinned to a commit SHA.
- Secret scanning with push protection, Dependabot alerts and CodeQL code
  scanning are enabled.

Good-faith security research on this project is welcome and we will not pursue
legal action for it. Please act in good faith: no privacy violations, no
destruction of data and no testing against other people's deployments.
