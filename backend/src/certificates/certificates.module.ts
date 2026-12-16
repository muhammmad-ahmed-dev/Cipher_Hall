import { Controller, Get, Injectable, Module, NotFoundException, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CurrentUser, Public } from '../common/decorators.js';
import type { AuthUser } from '../common/enums.js';

const CERT_SELECT = `
  SELECT cert.id, cert.verification_code AS "code", cert.issued_at AS "issuedAt",
         u.full_name AS "studentName", c.title AS "courseTitle", c.slug AS "courseSlug", c.level,
         ins.full_name AS "instructorName", cat.name AS "categoryName",
         (SELECT sum(duration_minutes) FROM lessons WHERE course_id = c.id)::int AS "totalMinutes"
    FROM certificates cert
    JOIN users u ON u.id = cert.user_id
    JOIN courses c ON c.id = cert.course_id
    JOIN users ins ON ins.id = c.instructor_id
    JOIN categories cat ON cat.id = c.category_id`;

@Injectable()
export class CertificatesService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  mine(userId: string) {
    return this.db.query(`${CERT_SELECT} WHERE cert.user_id = $1 ORDER BY cert.issued_at DESC`, [userId]);
  }

  async verify(code: string) {
    const [cert] = await this.db.query(`${CERT_SELECT} WHERE cert.verification_code = $1`, [code.toUpperCase()]);
    if (!cert) throw new NotFoundException('No certificate matches this verification code');
    return { valid: true, ...cert };
  }
}

@ApiTags('Certificates')
@Controller('certificates')
export class CertificatesController {
  constructor(private readonly certs: CertificatesService) {}

  @ApiBearerAuth()
  @Get('me')
  mine(@CurrentUser() user: AuthUser) {
    return this.certs.mine(user.id);
  }

  @Public()
  @Get('verify/:code')
  @ApiOperation({ summary: 'Public verification of a certificate code (e.g. CH-1A2B-3C4D)' })
  verify(@Param('code') code: string) {
    if (!/^CH-[0-9A-F]{4}-[0-9A-F]{4}$/i.test(code)) throw new NotFoundException('Invalid verification code format');
    return this.certs.verify(code);
  }
}

@Module({ controllers: [CertificatesController], providers: [CertificatesService] })
export class CertificatesModule {}
