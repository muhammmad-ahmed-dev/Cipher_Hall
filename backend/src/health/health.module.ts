import { Controller, Get, Module, ServiceUnavailableException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Public } from '../common/decorators.js';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  /** Used by Render's health check and the CI smoke test. */
  @Public()
  @SkipThrottle()
  @Get()
  async check() {
    const started = Date.now();
    try {
      await this.db.query('SELECT 1');
    } catch {
      throw new ServiceUnavailableException({ status: 'error', database: 'down' });
    }
    return {
      status: 'ok',
      database: 'up',
      dbLatencyMs: Date.now() - started,
      uptimeSeconds: Math.round(process.uptime()),
      version: process.env.npm_package_version ?? '2.0.0',
      aiTutor: process.env.ANTHROPIC_API_KEY || process.env.OPENROUTER_API_KEY ? 'llm' : 'retrieval-fallback',
    };
  }
}

@Module({ controllers: [HealthController] })
export class HealthModule {}
