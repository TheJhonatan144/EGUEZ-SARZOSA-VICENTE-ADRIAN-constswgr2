import { Injectable, LoggerService } from '@nestjs/common';

export type StructuredLogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';

export interface StructuredLogEntry {
  timestamp: string;
  level: StructuredLogLevel;
  context: string;
  message: string;
  trace?: string;
}

@Injectable()
export class StructuredLoggerService implements LoggerService {
  formatEntry(
    level: StructuredLogLevel,
    message: unknown,
    context?: string,
    trace?: string,
  ): string {
    const entry: StructuredLogEntry = {
      timestamp: new Date().toISOString(),
      level,
      context: context || 'Application',
      message: typeof message === 'string' ? message : JSON.stringify(message),
    };
    if (trace) {
      entry.trace = trace;
    }
    return JSON.stringify(entry);
  }

  log(message: unknown, context?: string): void {
    process.stdout.write(`${this.formatEntry('INFO', message, context)}\n`);
  }

  debug(message: unknown, context?: string): void {
    process.stdout.write(`${this.formatEntry('DEBUG', message, context)}\n`);
  }

  verbose(message: unknown, context?: string): void {
    process.stdout.write(`${this.formatEntry('DEBUG', message, context)}\n`);
  }

  warn(message: unknown, context?: string): void {
    process.stderr.write(`${this.formatEntry('WARN', message, context)}\n`);
  }

  error(message: unknown, trace?: string, context?: string): void {
    process.stderr.write(
      `${this.formatEntry('ERROR', message, context, trace)}\n`,
    );
  }
}
