import { BadRequestException, Global, Injectable, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const ALLOWED: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

export interface UploadedImage {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

/**
 * File storage. Uses Supabase Storage when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set
 * (the service key lives only on the server), otherwise the API's local ./uploads folder.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger('Storage');
  private readonly supabase: SupabaseClient | null;
  private readonly bucket: string;

  constructor(private readonly config: ConfigService) {
    const url = config.get<string>('SUPABASE_URL');
    const key = config.get<string>('SUPABASE_SERVICE_ROLE_KEY');
    this.bucket = config.get<string>('SUPABASE_STORAGE_BUCKET') || 'cipherhall-media';
    this.supabase = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
    this.logger.log(this.supabase ? `Using Supabase Storage bucket "${this.bucket}"` : 'Using local disk storage (./uploads)');
  }

  async saveImage(file: UploadedImage | undefined, folder: 'avatars' | 'thumbnails'): Promise<string> {
    if (!file) throw new BadRequestException('No file uploaded (form field name must be "file")');
    const ext = ALLOWED[file.mimetype];
    if (!ext) throw new BadRequestException('Only PNG, JPEG, WEBP or GIF images are allowed');
    if (file.size > MAX_UPLOAD_BYTES) throw new BadRequestException('Image must be 2 MB or smaller');
    if (!this.looksLikeImage(file.buffer, ext)) throw new BadRequestException('File content is not a valid image');

    const name = `${folder}/${randomUUID()}.${ext}`;
    if (this.supabase) {
      const { error } = await this.supabase.storage.from(this.bucket).upload(name, file.buffer, { contentType: file.mimetype });
      if (error) throw new BadRequestException(`Upload failed: ${error.message}`);
      return this.supabase.storage.from(this.bucket).getPublicUrl(name).data.publicUrl;
    }
    const dir = resolve(process.cwd(), 'uploads', folder);
    await mkdir(dir, { recursive: true });
    await writeFile(resolve(process.cwd(), 'uploads', name), file.buffer);
    const base = this.config.get<string>('PUBLIC_API_URL') ?? `http://localhost:${this.config.get('PORT') ?? 3000}`;
    return `${base.replace(/\/$/, '')}/uploads/${name}`;
  }

  /** Checks magic bytes so a renamed script can't be uploaded as an "image". */
  private looksLikeImage(buf: Buffer, ext: string): boolean {
    const hex = buf.subarray(0, 12).toString('hex');
    switch (ext) {
      case 'png':
        return hex.startsWith('89504e47');
      case 'jpg':
        return hex.startsWith('ffd8ff');
      case 'gif':
        return hex.startsWith('47494638');
      case 'webp':
        return hex.startsWith('52494646') && buf.subarray(8, 12).toString() === 'WEBP';
      default:
        return false;
    }
  }
}

@Global()
@Module({ providers: [StorageService], exports: [StorageService] })
export class StorageModule {}
