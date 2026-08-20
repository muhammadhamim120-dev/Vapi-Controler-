import readline from 'readline';
import { getConfig } from './config';
import { logger } from './utils/logger';
import { parseCommand } from './nlp/parser';
import { dispatch } from './nlp/dispatcher';
import { VapiApiError } from './api/client';

/**
 * CLI entry point for the Vapi Controller AI.
 *
 * Two modes:
 *   1. One-shot:      npm run cli -- "list assistants"
 *   2. Interactive:   npm run cli        (a REPL prompt)
 *
 * The flow is always the same: raw text → parseCommand → dispatch → print.
 * All error rendering is centralized here so handlers/services stay clean.
 */

async function main(): Promise<void> {
  // Load + validate config first; fail fast with a clear message.
  let config;
  try {
    config = getConfig();
  } catch (err) {
    logger.error((err as Error).message);
    process.exitCode = 1;
    return;
  }
  logger.setLevel(config.logLevel);

  const args = process.argv.slice(2).join(' ').trim();

  if (args) {
    // One-shot mode: run a single command and exit.
    await runOnce(args);
    return;
  }

  // Interactive mode.
  await runRepl();
}

/** Parse, dispatch, and print a single instruction. */
async function runOnce(input: string): Promise<void> {
  try {
    const command = parseCommand(input);
    const output = await dispatch(command);
    console.log(output);
  } catch (err) {
    printError(err);
    process.exitCode = 1;
  }
}

/** Interactive read-eval-print loop. */
async function runRepl(): Promise<void> {
  console.log('Vapi Controller AI — interactive mode. Type "help" or "exit".\n');

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: 'vapi> ',
  });

  rl.prompt();

  rl.on('line', async (line) => {
    const input = line.trim();

    if (/^(exit|quit)$/i.test(input)) {
      rl.close();
      return;
    }
    if (input === '') {
      rl.prompt();
      return;
    }

    try {
      const command = parseCommand(input);
      const output = await dispatch(command);
      console.log(output);
    } catch (err) {
      printError(err);
    }
    rl.prompt();
  });

  rl.on('close', () => {
    console.log('Goodbye.');
  });
}

/** Render any error uniformly for the user. */
function printError(err: unknown): void {
  if (err instanceof VapiApiError) {
    logger.error(`Vapi API error (${err.status}): ${err.message}`);
  } else if (err instanceof Error) {
    logger.error(err.message);
  } else {
    logger.error('Unknown error', err);
  }
}

main();
