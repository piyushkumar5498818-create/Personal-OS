export interface PracticeCommit {
  id: string;
  message: string;
  branch: string;
  files: string[];
  createdAt: string;
}

export interface PracticeGitState {
  initialized: boolean;
  head: string;
  branches: Record<string, string | null>;
  workingFiles: string[];
  stagedFiles: string[];
  commits: PracticeCommit[];
}

const STORAGE_KEY = 'personal-os:practice-git-v1';

const DEFAULT_STATE: PracticeGitState = {
  initialized: false,
  head: 'main',
  branches: { main: null },
  workingFiles: ['README.md', 'main.cpp'],
  stagedFiles: [],
  commits: [],
};

export function loadPracticeGitState(): PracticeGitState {
  if (typeof window === 'undefined') return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    return { ...DEFAULT_STATE, ...(JSON.parse(raw) as Partial<PracticeGitState>) };
  } catch {
    return DEFAULT_STATE;
  }
}

function saveState(state: PracticeGitState) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function runPracticeGitCommand(
  rawCommand: string,
  prev: PracticeGitState
): { nextState: PracticeGitState; output: string } {
  const trimmed = rawCommand.trim();
  if (!trimmed) {
    return { nextState: prev, output: '' };
  }

  const tokens = trimmed.match(/(?:[^\s"]+|"[^"]*")+/g) ?? [];
  const cmd = tokens[0] === 'git' ? tokens.slice(1) : tokens;
  const sub = (cmd[0] ?? '').toLowerCase();

  if (sub === 'help' || !sub) {
    return {
      nextState: prev,
      output: [
        'Practice Git Sandbox commands:',
        '  git init                  Initialize sandbox repository',
        '  touch <file>              Create a sample file in working tree',
        '  git status                Show branch, staged & unstaged files',
        '  git add <file | .>        Stage file(s) for commit',
        '  git commit -m "msg"       Record a commit on current branch',
        '  git branch [name]         List or create branch',
        '  git checkout [-b] <name>  Switch (or create & switch) branch',
        '  git merge <branch>        Merge branch into current HEAD',
        '  git log                   Show commit history',
        '  git reset                 Reset sandbox repository',
      ].join('\n'),
    };
  }

  if (tokens[0] === 'touch' && tokens[1]) {
    const file = tokens[1].replace(/^"|"$/g, '');
    if (prev.workingFiles.includes(file)) {
      return { nextState: prev, output: `Updated timestamp on ${file}` };
    }
    const next = { ...prev, workingFiles: [...prev.workingFiles, file] };
    saveState(next);
    return { nextState: next, output: `Created ${file}` };
  }

  if (sub === 'reset') {
    saveState(DEFAULT_STATE);
    return { nextState: DEFAULT_STATE, output: 'Practice Git sandbox reset.' };
  }

  if (sub === 'init') {
    const next: PracticeGitState = {
      ...DEFAULT_STATE,
      initialized: true,
    };
    saveState(next);
    return {
      nextState: next,
      output: 'Initialized empty Practice Git repository on branch main.',
    };
  }

  if (!prev.initialized) {
    return {
      nextState: prev,
      output: 'fatal: not a git repository. Run "git init" first.',
    };
  }

  if (sub === 'status') {
    const committedSet = new Set(
      prev.commits
        .filter((c) => c.branch === prev.head)
        .flatMap((c) => c.files)
    );
    const unstaged = prev.workingFiles.filter(
      (f) => !prev.stagedFiles.includes(f) && !committedSet.has(f)
    );
    const lines = [
      `On branch ${prev.head}`,
      `Staged (${prev.stagedFiles.length}): ${prev.stagedFiles.join(', ') || 'none'}`,
      `Untracked/Modified (${unstaged.length}): ${unstaged.join(', ') || 'none'}`,
    ];
    return { nextState: prev, output: lines.join('\n') };
  }

  if (sub === 'add') {
    const target = cmd[1];
    if (!target) {
      return { nextState: prev, output: 'Nothing specified, nothing added.' };
    }
    if (target === '.' || target === '-A') {
      const next = { ...prev, stagedFiles: [...prev.workingFiles] };
      saveState(next);
      return {
        nextState: next,
        output: `Staged ${next.stagedFiles.length} file(s).`,
      };
    }
    if (!prev.workingFiles.includes(target)) {
      return {
        nextState: prev,
        output: `fatal: pathspec '${target}' did not match any files (try "touch ${target}")`,
      };
    }
    const stagedFiles = prev.stagedFiles.includes(target)
      ? prev.stagedFiles
      : [...prev.stagedFiles, target];
    const next = { ...prev, stagedFiles };
    saveState(next);
    return { nextState: next, output: `Staged '${target}'.` };
  }

  if (sub === 'commit') {
    const msgIdx = cmd.indexOf('-m');
    const rawMsg = msgIdx !== -1 ? cmd[msgIdx + 1] : undefined;
    const message = rawMsg ? rawMsg.replace(/^"|"$/g, '') : '';
    if (!message) {
      return { nextState: prev, output: 'Aborting commit: pass -m "message".' };
    }
    if (prev.stagedFiles.length === 0) {
      return {
        nextState: prev,
        output: 'Nothing to commit (use "git add ." first).',
      };
    }
    const id = Math.random().toString(16).slice(2, 9);
    const commit: PracticeCommit = {
      id,
      message,
      branch: prev.head,
      files: [...prev.stagedFiles],
      createdAt: new Date().toISOString(),
    };
    const next: PracticeGitState = {
      ...prev,
      branches: { ...prev.branches, [prev.head]: id },
      stagedFiles: [],
      commits: [commit, ...prev.commits],
    };
    saveState(next);
    return {
      nextState: next,
      output: `[${prev.head} ${id}] ${message} (${commit.files.length} file(s))`,
    };
  }

  if (sub === 'branch') {
    const name = cmd[1];
    if (!name) {
      const list = Object.keys(prev.branches)
        .map((b) => (b === prev.head ? `* ${b}` : `  ${b}`))
        .join('\n');
      return { nextState: prev, output: list };
    }
    if (prev.branches[name] !== undefined) {
      return { nextState: prev, output: `fatal: branch '${name}' already exists.` };
    }
    const next: PracticeGitState = {
      ...prev,
      branches: { ...prev.branches, [name]: prev.branches[prev.head] ?? null },
    };
    saveState(next);
    return { nextState: next, output: `Created branch '${name}'.` };
  }

  if (sub === 'checkout') {
    const createNew = cmd[1] === '-b';
    const target = createNew ? cmd[2] : cmd[1];
    if (!target) {
      return { nextState: prev, output: 'Usage: git checkout [-b] <branch>' };
    }
    if (createNew) {
      const next: PracticeGitState = {
        ...prev,
        head: target,
        branches: { ...prev.branches, [target]: prev.branches[prev.head] ?? null },
      };
      saveState(next);
      return { nextState: next, output: `Switched to a new branch '${target}'.` };
    }
    if (prev.branches[target] === undefined) {
      return {
        nextState: prev,
        output: `error: pathspec '${target}' did not match any branch.`,
      };
    }
    const next: PracticeGitState = { ...prev, head: target };
    saveState(next);
    return { nextState: next, output: `Switched to branch '${target}'.` };
  }

  if (sub === 'merge') {
    const source = cmd[1];
    if (!source || prev.branches[source] === undefined) {
      return { nextState: prev, output: `merge: '${source ?? ''}' not found.` };
    }
    if (source === prev.head) {
      return { nextState: prev, output: 'Already up to date.' };
    }
    const id = Math.random().toString(16).slice(2, 9);
    const mergeCommit: PracticeCommit = {
      id,
      message: `Merge branch '${source}' into ${prev.head}`,
      branch: prev.head,
      files: [...prev.workingFiles],
      createdAt: new Date().toISOString(),
    };
    const next: PracticeGitState = {
      ...prev,
      branches: { ...prev.branches, [prev.head]: id },
      commits: [mergeCommit, ...prev.commits],
    };
    saveState(next);
    return { nextState: next, output: `Merged '${source}' into '${prev.head}' (${id}).` };
  }

  if (sub === 'log') {
    if (prev.commits.length === 0) {
      return { nextState: prev, output: 'No commits yet on any branch.' };
    }
    const out = prev.commits
      .slice(0, 12)
      .map((c) => `${c.id} (${c.branch}) ${c.message}`)
      .join('\n');
    return { nextState: prev, output: out };
  }

  return {
    nextState: prev,
    output: `git: '${sub}' is not supported in Practice Sandbox. Type "git help" for commands.`,
  };
}
