/**
 * The one place the facts live. The shelf, the book and the television all read from here, so a new
 * job or project is one edit.
 *
 * Only things already public on LinkedIn or GitHub belong in this file.
 */

export const person = {
  name: 'João Veríssimo',
  role: 'Senior full stack developer, team leader and delivery owner',
  company: 'Runtime Revolution',
  place: 'Lisbon area, Portugal',
  line: 'I build products from an empty repo to production, and lead the teams that ship them.',
} as const;

export const links = {
  github: 'https://github.com/JoaoCVerissimo',
  linkedin: 'https://www.linkedin.com/in/joao-verissimo-dev/',
  paper: 'https://doi.org/10.3390/informatics9010029',
  article: 'https://runtime-revolution.com/insights/lighthouse-googles-performance-wizard',
} as const;

export interface Chapter {
  /** Also its address: `/study/book/#shop`, `/study/shelf/#shop`. */
  id: string;
  /** First and last month, as YYYY-MM. `to` is null while it is still going on. */
  from: string;
  to: string | null;
  when: string;
  place: string;
  org: string;
  role: string;
  title: string;
  /** What came of it, by the title it was printed under. The one above is only that of the chapter. */
  printed?: string;
  story: string;
  facts: string[];
}

export const chapters: Chapter[] = [
  {
    id: 'shop',
    from: '2018-04',
    to: '2018-09',
    when: 'April to September 2018',
    place: 'Samora Correia',
    org: 'Sport Zone',
    role: 'Store operator, part-time',
    title: 'The shop floor',
    story:
      'My first job was in a sports shop in Samora Correia. Six months of part-time shifts, and a good place to learn how to talk to people about what they actually need.',
    facts: ['Six months, part-time, on site', 'Main lesson: communication'],
  },
  {
    id: 'tomar',
    from: '2018-09',
    to: '2021-07',
    when: '2018 to 2021',
    place: 'Tomar',
    org: 'Polytechnic University of Tomar',
    role: 'BSc in Computer Science',
    title: 'The Templar town',
    story:
      'A computer science degree in Tomar, finished with 16 out of 20. I was course representative, sat on the Pedagogical Council for the students, and mentored the people who came in after me.',
    facts: [
      'Final grade 16/20',
      'Course representative',
      'Student member of the Pedagogical Council',
      'Mentorship team',
    ],
  },
  {
    id: 'rowing',
    from: '2021-11',
    to: '2022-04',
    when: 'November 2021 to April 2022',
    place: 'Lisbon area, remote',
    org: 'Runtime Revolution',
    role: 'Frontend developer',
    title: 'Learning to row',
    story:
      'I joined Runtime Revolution and started on a React Native app for connected rowing machines: a live class on the screen, live numbers from the machine over Bluetooth and Wi-Fi.',
    facts: [
      'One navigator for around 20 screens',
      'Re-render tooling and faster images on a production Redux app',
      'Crash recovery, analytics and regular releases',
    ],
  },
  {
    id: 'paper',
    from: '2022-03',
    to: '2022-03',
    when: 'Published 20 March 2022',
    place: 'Informatics, vol. 9, issue 1',
    org: 'Informatics (MDPI)',
    role: 'Co-author',
    title: 'The paper',
    // Letter by letter as on the page of the journal, which `links.paper` leads to.
    printed: 'Benchmarking Deep Learning Methods for Behaviour-Based Network Intrusion Detection',
    story:
      'Can a neural network spot an attack from behaviour alone? Six of us benchmarked CNN, LSTM and hybrid models on a public intrusion dataset and wrote it up. It passed peer review, and people keep citing it.',
    facts: [
      'Peer-reviewed and open access',
      'CNN, LSTM and hybrid models compared on CSE-CIC-IDS2018',
      'More than 30 citations',
    ],
  },
  {
    id: 'platform',
    from: '2022-04',
    to: '2025-09',
    when: 'April 2022 to September 2025',
    place: 'Lisbon area, remote',
    org: 'Runtime Revolution',
    role: 'Full stack developer',
    title: 'The long build',
    story:
      'Three and a half years on one product: a platform where HR teams find, compare and evaluate software. I became the top contributor to the part its members use.',
    facts: [
      'Two Next.js apps and their component library',
      'The whole sign-in layer, with Microsoft Entra single sign-on',
      'A RAG assistant living inside Microsoft Teams',
      'Malware-scanned uploads, canary releases, maintenance mode',
      'Django, Elasticsearch and Redis on the other side',
    ],
  },
  {
    id: 'stage',
    from: '2025-10',
    to: '2026-11',
    when: 'October 2025 to November 2026',
    place: 'Lisbon area, remote',
    org: 'Runtime Revolution',
    role: 'Full stack developer, team leader',
    title: 'Opening night',
    story:
      'PerformaMatch is a casting marketplace for the performing arts, and I was its lead developer from the empty repo to production. In the same stretch I rebuilt the platform our own company runs on.',
    facts: [
      'AI matching between artists and roles, with its reasons',
      'Subscriptions, weekly digests, auto-apply, resumable video uploads',
      'AWS with Terraform, ECS Fargate and CI/CD',
      'A decade-old Rails app moved onto Odoo, with a React front end',
    ],
  },
  {
    id: 'now',
    from: '2026-11',
    to: null,
    when: 'Since November 2026',
    place: 'Lisbon area, remote',
    org: 'Runtime Revolution',
    role: 'Senior full stack developer, team leader, delivery owner',
    title: 'Both banks of the river',
    story:
      'I answer for delivery on two client engagements, lead a team, and still write the code. I also help the whole company work with AI: talks, one-to-one coaching, onboarding, and tools that take over the monthly admin.',
    facts: [
      'Delivery owner on two client engagements',
      'Owner and maintainer of the platform the company runs on',
      'Talks on Claude, agent skills, mods and MCP servers',
      'An agent that finds candidates across thousands of profiles',
    ],
  },
];

export interface Project {
  id: string;
  name: string;
  /** Month it was published, as YYYY-MM. */
  since: string;
  line: string;
  language: string;
  url: string;
  /** One true number about it, taken from its README. */
  figure: { value: number; unit: string };
  kind: 'money' | 'learning' | 'tools' | 'ai' | 'systems';
}

const repo = (name: string) => `https://github.com/JoaoCVerissimo/${name}`;

export const projects: Project[] = [
  {
    id: 'chainlab',
    name: 'ChainLab',
    since: '2026-09',
    line: 'Bitcoin and Ethereum, byte by byte. You build each mechanism from scratch, then prove it against mainnet.',
    language: 'TypeScript',
    url: repo('chainlab'),
    figure: { value: 18, unit: 'levels' },
    kind: 'money',
  },
  {
    id: 'undertone',
    name: 'Undertone',
    since: '2026-09',
    line: 'Paste a YouTube link into the Mac menu bar and just listen. No tab, no video, no ads.',
    language: 'Swift',
    url: repo('undertone'),
    figure: { value: 40, unit: 'MB while playing' },
    kind: 'tools',
  },
  {
    id: 'market-intel-platform',
    name: 'Market Intelligence',
    since: '2026-03',
    line: 'Crypto, metals and oil prices, with alerts and strategy backtests on an event-sourced core.',
    language: 'TypeScript',
    url: repo('market-intel-platform'),
    figure: { value: 8, unit: 'services' },
    kind: 'money',
  },
  {
    id: 'algo-learn',
    name: 'AlgoLearn',
    since: '2026-03',
    line: 'Algorithms you can step through, forwards and backwards, then solve in a sandbox.',
    language: 'TypeScript',
    url: repo('algo-learn'),
    figure: { value: 5, unit: 'algorithms' },
    kind: 'learning',
  },
  {
    id: 'archlens',
    name: 'ArchLens',
    since: '2026-03',
    line: 'Point it at a repository and get the review a staff engineer would write.',
    language: 'TypeScript',
    url: repo('archlens'),
    figure: { value: 3, unit: 'services' },
    kind: 'ai',
  },
  {
    id: 'code-optimizer',
    name: 'Code Optimizer',
    since: '2026-03',
    line: 'Claude writes faster versions of your code, then they race each other in sandboxes.',
    language: 'TypeScript',
    url: repo('code-optimizer'),
    figure: { value: 4, unit: 'languages' },
    kind: 'ai',
  },
  {
    id: 'observability-platform',
    name: 'ObsLens',
    since: '2026-03',
    line: 'Logs, metrics and traces for your own apps, on your own machine.',
    language: 'TypeScript',
    url: repo('observability-platform'),
    figure: { value: 3, unit: 'signals' },
    kind: 'systems',
  },
  {
    id: 'collab-editor',
    name: 'Collab Editor',
    since: '2026-03',
    line: 'Several people in one document, live cursors, no conflicts.',
    language: 'TypeScript',
    url: repo('collab-editor'),
    figure: { value: 4, unit: 'parts' },
    kind: 'systems',
  },
  {
    id: 'taskflow',
    name: 'TaskFlow',
    since: '2026-03',
    line: 'A distributed job queue that scales sideways and shows its work.',
    language: 'TypeScript',
    url: repo('taskflow'),
    figure: { value: 3, unit: 'components' },
    kind: 'systems',
  },
  {
    id: 'personal-data-hub',
    name: 'Personal Data Hub',
    since: '2026-03',
    line: 'Ask questions of your own repos, documents, mail and notes.',
    language: 'Python',
    url: repo('personal-data-hub'),
    figure: { value: 768, unit: 'dimensions' },
    kind: 'ai',
  },
  {
    id: 'rag-knowledge-base',
    name: 'RAG Knowledge Base',
    since: '2026-03',
    line: 'Upload documents, ask a question, get an answer that cites its source.',
    language: 'Python',
    url: repo('rag-knowledge-base'),
    figure: { value: 384, unit: 'dimensions' },
    kind: 'ai',
  },
  {
    id: 'yt-toolkit',
    name: 'YT Toolkit',
    since: '2026-03',
    line: 'Download, summarise and search YouTube videos from one page.',
    language: 'TypeScript',
    url: repo('YT-Toolkit'),
    figure: { value: 2160, unit: 'lines, top quality' },
    kind: 'tools',
  },
  {
    id: 'dotfiles',
    name: 'Dotfiles',
    since: '2026-09',
    line: 'My Mac as code, with six Claude Code mods of my own.',
    language: 'Shell',
    url: repo('dotfiles'),
    figure: { value: 6, unit: 'mods' },
    kind: 'tools',
  },
];

/** Published things that are not code. The paper has a chapter of its own above. */
export const writing = [
  {
    id: 'lighthouse',
    title: 'Lighthouse, Google’s performance wizard',
    short: 'Lighthouse',
    since: '2024-10',
    when: '14 October 2024',
    where: 'Runtime Revolution',
    line: 'An introduction to the audit tool that already lives in your browser: how fast a site is, how accessible, and how easy to find.',
    url: links.article,
    figure: { value: 5, unit: 'minute read' },
  },
] as const;

/** From Nuoya Li's public LinkedIn recommendation, July 2026. */
export const quote = {
  text: 'I could hand him context and trust him to run with it.',
  by: 'Nuoya Li',
  role: 'Founder and CEO, PerformaMatch',
} as const;

export const stack = [
  'TypeScript', 'React', 'Next.js', 'React Native', 'Python', 'Django', 'Ruby on Rails', 'Node.js',
  'PostgreSQL', 'Prisma', 'Redis', 'Elasticsearch', 'Docker', 'Terraform', 'AWS', 'Azure', 'Stripe',
  'Claude', 'MCP', 'RAG',
] as const;

export const certificates = [
  { name: 'Claude Code in Action', by: 'Anthropic', when: '2026-03' },
  { name: 'Claude 101', by: 'Anthropic', when: '2026-03' },
] as const;

/**
 * Books João has read or is reading. Empty on purpose: nothing here is guessed.
 * Add `{ title, author }` entries and The Shelf gives them a row of their own.
 */
export const reading: { title: string; author: string; note?: string }[] = [];
