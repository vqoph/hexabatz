import { accessSync, constants } from 'fs';
import { spawn } from 'child_process';
import { delimiter, join } from 'path';
import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';

/** Thrown / converted when the pandoc CLI cannot be found or executed. */
export class PandocNotAvailableError extends Error {
  constructor(
    message = 'pandoc binary not found. Install pandoc to enable DOCX/ODT/RTF/EPUB conversion.',
  ) {
    super(message);
    this.name = 'PandocNotAvailableError';
  }
}

export type PandocConvertOptions = {
  /** Pandoc `-f` value (e.g. `markdown`, `docx`). */
  from: string;
  /** Pandoc `-t` value (e.g. `docx`, `markdown`). */
  to: string;
  input: Uint8Array;
  /** Extra CLI args after `-f`/`-t` (e.g. metadata). */
  extraArgs?: string[];
};

/**
 * Resolve an executable pandoc binary.
 *
 * Order: `explicitPath` → `PANDOC_PATH` env → first `pandoc` on `PATH`.
 */
export function resolvePandocBinary(explicitPath?: string): string {
  const candidates = [explicitPath, process.env.PANDOC_PATH, ...pathCandidates('pandoc')].filter(
    (p): p is string => typeof p === 'string' && p.length > 0,
  );

  for (const candidate of candidates) {
    try {
      accessSync(candidate, constants.X_OK);
      return candidate;
    } catch {
      // try next
    }
  }

  throw new PandocNotAvailableError();
}

function pathCandidates(binary: string): string[] {
  const pathEnv = process.env.PATH ?? '';
  return pathEnv
    .split(delimiter)
    .filter(Boolean)
    .map((dir) => join(dir, binary));
}

/**
 * Run pandoc with stdin → stdout. Throws {@link PandocNotAvailableError} or
 * {@link ServiceUnavailableException} on failure.
 */
export async function runPandoc(options: PandocConvertOptions): Promise<Uint8Array> {
  let binary: string;
  try {
    binary = resolvePandocBinary();
  } catch (err) {
    if (err instanceof PandocNotAvailableError) {
      throw new ServiceUnavailableException(err.message);
    }
    throw err;
  }

  const args = [
    '-f',
    options.from,
    '-t',
    options.to,
    '--wrap=none',
    ...(options.extraArgs ?? []),
    '-o',
    '-',
  ];

  return new Promise<Uint8Array>((resolve, reject) => {
    const child = spawn(binary, args, {
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];

    child.stdout.on('data', (chunk: Buffer) => stdoutChunks.push(chunk));
    child.stderr.on('data', (chunk: Buffer) => stderrChunks.push(chunk));

    child.on('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'ENOENT') {
        reject(
          new ServiceUnavailableException(
            'pandoc binary not found. Install pandoc to enable DOCX/ODT/RTF/EPUB conversion.',
          ),
        );
        return;
      }
      reject(err);
    });

    child.on('close', (code) => {
      if (code !== 0) {
        const stderr = Buffer.concat(stderrChunks).toString('utf8').trim();
        reject(
          new BadRequestException(
            stderr
              ? `pandoc failed (exit ${code}): ${stderr}`
              : `pandoc failed with exit code ${code}`,
          ),
        );
        return;
      }
      resolve(new Uint8Array(Buffer.concat(stdoutChunks)));
    });

    child.stdin.write(Buffer.from(options.input));
    child.stdin.end();
  });
}
