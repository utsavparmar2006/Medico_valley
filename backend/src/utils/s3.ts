import { Readable } from 'stream';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';

export const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';

let client: S3Client | null = null;

// Env is read lazily so scripts can load .env before the first S3 call.
export function getS3Bucket(): string {
  return process.env.AWS_BUCKET_NAME || '';
}

export function getS3Region(): string {
  return process.env.AWS_REGION || 'ap-south-1';
}

export function getS3Client(): S3Client {
  if (!client) {
    client = new S3Client({
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
      },
      region: getS3Region(),
    });
  }
  return client;
}

export function getS3PublicUrl(key: string): string {
  return `https://${getS3Bucket()}.s3.${getS3Region()}.amazonaws.com/${key}`;
}

export async function putS3Object(
  key: string,
  body: Buffer | Readable,
  contentType: string,
  options: { contentLength?: number; cacheControl?: string } = {}
): Promise<void> {
  await getS3Client().send(
    new PutObjectCommand({
      Bucket: getS3Bucket(),
      Key: key,
      Body: body,
      ContentType: contentType,
      ContentLength: options.contentLength ?? (Buffer.isBuffer(body) ? body.length : undefined),
      CacheControl: options.cacheControl ?? IMMUTABLE_CACHE_CONTROL,
    })
  );
}

export async function getS3ObjectBuffer(key: string): Promise<Buffer> {
  const response = await getS3Client().send(
    new GetObjectCommand({
      Bucket: getS3Bucket(),
      Key: key,
    })
  );
  if (!response.Body) {
    throw new Error(`Empty S3 object body for key: ${key}`);
  }
  const bytes = await response.Body.transformToByteArray();
  return Buffer.from(bytes);
}
