import { Controller, Get, Global, Module, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { CurrentUser, Public } from '../common/decorators.js';
import type { AuthUser } from '../common/enums.js';
import { GamificationService } from './gamification.service.js';

class LeaderboardQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}

@ApiTags('Gamification')
@Controller()
export class GamificationController {
  constructor(private readonly gamification: GamificationService) {}

  @Public()
  @Get('leaderboard')
  leaderboard(@Query() q: LeaderboardQuery) {
    return this.gamification.leaderboard(q.limit);
  }

  @ApiBearerAuth()
  @Get('achievements/me')
  myAchievements(@CurrentUser() user: AuthUser) {
    return this.gamification.achievementsFor(user.id);
  }
}

@Global()
@Module({
  controllers: [GamificationController],
  providers: [GamificationService],
  exports: [GamificationService],
})
export class GamificationModule {}
