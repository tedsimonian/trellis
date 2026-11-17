import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const runFile = promisify(execFile);

export interface Toolchain {
  readonly java: string;
  readonly tlaTools: string;
  readonly engine: string;
}

interface PinnedFile {
  readonly url: string;
  readonly sha256: string;
}

interface JavaArchive extends PinnedFile {
  readonly javaInside: string;
}

const TLA_TOOLS: PinnedFile & { readonly file: string } = {
  url: 'https://github.com/tlaplus/tlaplus/releases/download/v1.7.4/tla2tools.jar',
  sha256: '936a262061c914694dfd669a543be24573c45d5aa0ff20a8b96b23d01e050e88',
  file: 'tla2tools-1.7.4.jar',
};

const ENGINE = {
  repository: 'https://github.com/cursor/plugins',
  commit: '2f87c854fe3e2fcda44ca86b46ede35aad3c46b7',
  folder: 'pstack/skills/statechart/scripts',
};

const JAVA_RELEASE_FOLDER = 'jdk-25.0.5+8-jre';

const JAVA_DOWNLOADS =
  'https://github.com/adoptium/temurin25-binaries/releases/download/jdk-25.0.5%2B8';

const JAVA_ARCHIVES: Readonly<Record<string, JavaArchive>> = {
  'linux-x64': {
    url: `${JAVA_DOWNLOADS}/OpenJDK25U-jre_x64_linux_hotspot_25.0.5_8.tar.gz`,
    sha256: '6fac98f0c8202efc3135a9e9e42aa61963ec42d1c5cbb40caf231e7b14a24ef6',
    javaInside: 'bin/java',
  },
  'linux-arm64': {
    url: `${JAVA_DOWNLOADS}/OpenJDK25U-jre_aarch64_linux_hotspot_25.0.5_8.tar.gz`,
    sha256: '963931723891302ebb2687178532c3d793d71e2577cd058061c7efb396140a86',
    javaInside: 'bin/java',
  },
  'darwin-x64': {
    url: `${JAVA_DOWNLOADS}/OpenJDK25U-jre_x64_mac_hotspot_25.0.5_8.tar.gz`,
    sha256: '806902c796c670969b7b27df73b8f0fe0924a61bd65083aa53064115e49cab2d',
    javaInside: 'Contents/Home/bin/java',
  },
  'darwin-arm64': {
    url: `${JAVA_DOWNLOADS}/OpenJDK25U-jre_aarch64_mac_hotspot_25.0.5_8.tar.gz`,
    sha256: '72ebd76b502c849e88dea39afae51baf5f82f2b5b1b6389c28ea707b20451bce',
    javaInside: 'Contents/Home/bin/java',
  },
};

async function exists(file: string): Promise<boolean> {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

/** Builds a tool in a scratch folder and renames it into place, so two gates that start at once never see half a tool. */
async function installed(
  target: string,
  build: (scratch: string) => Promise<string>,
): Promise<string> {
  if (await exists(target)) return target;
  const scratch = await mkdtemp(`${target}.part-`);
  try {
    const built = await build(scratch);
    await rename(built, target).catch(async (error: unknown) => {
      if (!(await exists(target))) throw error;
    });
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
  return target;
}

/** Downloads a file and refuses it unless its sha256 is the pinned one. */
async function verifiedDownload(pinned: PinnedFile): Promise<Buffer> {
  const response = await fetch(pinned.url);
  if (!response.ok) throw new Error(`Could not download ${pinned.url}: HTTP ${response.status}.`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const digest = createHash('sha256').update(bytes).digest('hex');
  if (digest !== pinned.sha256)
    throw new Error(`${pinned.url} has sha256 ${digest}, not the pinned ${pinned.sha256}.`);
  return bytes;
}

async function tlaTools(cache: string): Promise<string> {
  return installed(path.join(cache, TLA_TOOLS.file), async (scratch) => {
    const jar = path.join(scratch, TLA_TOOLS.file);
    await writeFile(jar, await verifiedDownload(TLA_TOOLS));
    return jar;
  });
}

function javaArchive(): JavaArchive {
  const platform = `${process.platform}-${process.arch}`;
  const archive = JAVA_ARCHIVES[platform];
  if (archive === undefined)
    throw new Error(`No pinned Java for ${platform}. Set JAVA to a Java 11 or later binary.`);
  return archive;
}

/** Returns the Java that runs TLC: the binary JAVA names, or else a pinned Temurin runtime. */
async function java(cache: string): Promise<string> {
  const chosen = process.env['JAVA'];
  if (chosen !== undefined && chosen !== '') return chosen;
  const archive = javaArchive();
  const target = path.join(cache, `${JAVA_RELEASE_FOLDER}-${process.platform}-${process.arch}`);
  const home = await installed(target, async (scratch) => {
    const tarball = path.join(scratch, 'java.tar.gz');
    await writeFile(tarball, await verifiedDownload(archive));
    await runFile('tar', ['-xzf', tarball, '-C', scratch]);
    return path.join(scratch, JAVA_RELEASE_FOLDER);
  });
  return path.join(home, archive.javaInside);
}

async function git(folder: string, args: readonly string[]): Promise<void> {
  await runFile('git', ['-C', folder, ...args]);
}

/** Fetches only the statechart engine's scripts at the pinned commit, which names their exact contents. */
async function engine(cache: string): Promise<string> {
  return installed(path.join(cache, `engine-${ENGINE.commit}`), async (scratch) => {
    await git(scratch, ['init', '--quiet']);
    await git(scratch, ['remote', 'add', 'origin', ENGINE.repository]);
    await git(scratch, ['sparse-checkout', 'set', '--no-cone', `/${ENGINE.folder}/`]);
    await git(scratch, [
      'fetch',
      '--quiet',
      '--depth=1',
      '--filter=blob:none',
      'origin',
      ENGINE.commit,
    ]);
    await git(scratch, ['checkout', '--quiet', 'FETCH_HEAD']);
    return path.join(scratch, ENGINE.folder);
  });
}

function cacheFolder(): string {
  const base = process.env['XDG_CACHE_HOME'] ?? path.join(os.homedir(), '.cache');
  return path.join(base, 'trellis', 'statechart');
}

/** Returns Java, TLC and the statechart engine, downloading each the first time into the user's cache. */
export async function toolchain(): Promise<Toolchain> {
  const cache = cacheFolder();
  await mkdir(cache, { recursive: true });
  const [javaBinary, jar, scripts] = await Promise.all([
    java(cache),
    tlaTools(cache),
    engine(cache),
  ]);
  return { java: javaBinary, tlaTools: jar, engine: scripts };
}
