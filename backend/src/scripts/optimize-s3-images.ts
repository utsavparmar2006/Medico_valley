/**
 * Backfill: compress images that are already on S3 and point the database at the optimized copies.
 *
 * Usage (from the backend folder):
 *   npm run optimize-images                 # dry run: downloads + measures, changes nothing
 *   npm run optimize-images -- --limit=5    # dry run on the first 5 images
 *   npm run optimize-images -- --apply      # uploads optimized copies and updates MongoDB
 *
 * Original S3 objects are never modified or deleted.
 * Before any database change, affected documents and the old->new URL map are written to
 * backend/backup/media-optimization-<timestamp>/ so the change can be reverted.
 */
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import dotenv from 'dotenv';
import mongoose, { Model } from 'mongoose';
import Category from '../models/Category';
import Subcategory from '../models/Subcategory';
import Product from '../models/Product';
import Blog from '../models/Blog';
import Client from '../models/Client';
import Sector from '../models/Sector';
import SolutionCard from '../models/SolutionCard';
import FeaturedSpotlight from '../models/FeaturedSpotlight';
import DeltaDifferenceCard from '../models/DeltaDifferenceCard';
import { getS3Bucket, getS3Region, getS3PublicUrl, getS3ObjectBuffer, putS3Object } from '../utils/s3';
import { isOptimizableImage, optimizeImage } from '../utils/media';

dotenv.config({ path: path.join(__dirname, '../../.env') });

const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const limitArg = args.find((arg) => arg.startsWith('--limit='));
const LIMIT = limitArg ? Number(limitArg.split('=')[1]) : Infinity;

const OPTIMIZED_PREFIX = 'uploads/optimized/';
const SKIP_FIELDS = new Set(['_id', '__v', 'createdAt', 'updatedAt']);

const CONTENT_MODELS: { name: string; model: Model<any> }[] = [
  { name: 'Category', model: Category },
  { name: 'Subcategory', model: Subcategory },
  { name: 'Product', model: Product },
  { name: 'Blog', model: Blog },
  { name: 'Client', model: Client },
  { name: 'Sector', model: Sector },
  { name: 'SolutionCard', model: SolutionCard },
  { name: 'FeaturedSpotlight', model: FeaturedSpotlight },
  { name: 'DeltaDifferenceCard', model: DeltaDifferenceCard },
];

interface ResultRow {
  url: string;
  status: 'optimized' | 'skipped' | 'failed';
  originalBytes?: number;
  optimizedBytes?: number;
  newUrl?: string;
  error?: string;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (Object.prototype.toString.call(value) !== '[object Object]') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function collectStrings(value: unknown, out: string[]): void {
  if (typeof value === 'string') {
    out.push(value);
  } else if (Array.isArray(value)) {
    value.forEach((item) => collectStrings(item, out));
  } else if (isPlainObject(value)) {
    for (const [field, nested] of Object.entries(value)) {
      if (!SKIP_FIELDS.has(field)) collectStrings(nested, out);
    }
  }
}

function replaceUrlsDeep(value: unknown, urlMap: Map<string, string>): unknown {
  if (typeof value === 'string') {
    let result = value;
    for (const [oldUrl, newUrl] of urlMap) {
      if (result.includes(oldUrl)) result = result.split(oldUrl).join(newUrl);
    }
    return result;
  }
  if (Array.isArray(value)) {
    return value.map((item) => replaceUrlsDeep(item, urlMap));
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [field, nested] of Object.entries(value)) {
      out[field] = replaceUrlsDeep(nested, urlMap);
    }
    return out;
  }
  return value;
}

function urlToKey(url: string): string | null {
  const marker = '.amazonaws.com/';
  const index = url.indexOf(marker);
  if (index === -1) return null;
  try {
    return decodeURIComponent(url.slice(index + marker.length));
  } catch {
    return null;
  }
}

function buildOptimizedKey(originalKey: string): string {
  const base =
    path.posix
      .basename(originalKey, path.posix.extname(originalKey))
      .replace(/[^a-zA-Z0-9._-]+/g, '-')
      .slice(0, 80) || 'image';
  const hash = crypto.createHash('md5').update(originalKey).digest('hex').slice(0, 8);
  return `${OPTIMIZED_PREFIX}${base}-${hash}.webp`;
}

function toMB(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(2);
}

async function run() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    console.error('MONGO_URI is not defined in backend/.env');
    process.exit(1);
  }
  if (!getS3Bucket()) {
    console.error('AWS_BUCKET_NAME is not defined in backend/.env');
    process.exit(1);
  }

  console.log(`Mode: ${APPLY ? 'APPLY (uploads + database updates)' : 'DRY RUN (no changes)'}`);
  console.log(`Bucket: ${getS3Bucket()} (${getS3Region()})`);

  await mongoose.connect(mongoUri);

  const urlRegex = new RegExp(
    `https?://${escapeRegex(getS3Bucket())}\\.s3(?:[.-]${escapeRegex(getS3Region())})?\\.amazonaws\\.com/[^\\s"'<>()?#]+`,
    'g'
  );

  const docsByModel = new Map<string, any[]>();
  const candidateUrls = new Set<string>();

  for (const { name, model } of CONTENT_MODELS) {
    const docs = await model.find({}).lean();
    docsByModel.set(name, docs);

    const strings: string[] = [];
    docs.forEach((doc) => collectStrings(doc, strings));

    for (const value of strings) {
      for (const match of value.matchAll(urlRegex)) {
        const url = match[0];
        const key = urlToKey(url);
        if (!key || key.startsWith(OPTIMIZED_PREFIX)) continue;
        if (!isOptimizableImage(undefined, key)) continue;
        candidateUrls.add(url);
      }
    }
  }

  console.log(`Found ${candidateUrls.size} JPEG/PNG/TIFF images on S3 referenced by the database.\n`);

  const results: ResultRow[] = [];
  const urlMap = new Map<string, string>();
  let processed = 0;

  for (const url of candidateUrls) {
    if (processed >= LIMIT) break;
    processed++;

    const key = urlToKey(url) as string;
    try {
      const original = await getS3ObjectBuffer(key);
      const optimized = await optimizeImage(original, original.length, key);

      if (!optimized) {
        results.push({ url, status: 'skipped', originalBytes: original.length });
        console.log(`[skip] ${key} (${toMB(original.length)} MB, already efficient)`);
        continue;
      }

      const newKey = buildOptimizedKey(key);
      const newUrl = getS3PublicUrl(newKey);
      if (APPLY) {
        await putS3Object(newKey, optimized.buffer, optimized.contentType);
      }

      urlMap.set(url, newUrl);
      results.push({
        url,
        status: 'optimized',
        originalBytes: original.length,
        optimizedBytes: optimized.buffer.length,
        newUrl,
      });
      console.log(`[ok]   ${key}: ${toMB(original.length)} MB -> ${toMB(optimized.buffer.length)} MB`);
    } catch (error: any) {
      results.push({ url, status: 'failed', error: error.message });
      console.error(`[fail] ${key}: ${error.message}`);
    }
  }

  const optimizedRows = results.filter((row) => row.status === 'optimized');
  const beforeBytes = optimizedRows.reduce((sum, row) => sum + (row.originalBytes || 0), 0);
  const afterBytes = optimizedRows.reduce((sum, row) => sum + (row.optimizedBytes || 0), 0);

  console.log('\n===== Summary =====');
  console.log(`Processed: ${results.length}`);
  console.log(`Optimized: ${optimizedRows.length}`);
  console.log(`Skipped:   ${results.filter((row) => row.status === 'skipped').length}`);
  console.log(`Failed:    ${results.filter((row) => row.status === 'failed').length}`);
  console.log(`Size: ${toMB(beforeBytes)} MB -> ${toMB(afterBytes)} MB (saved ${toMB(beforeBytes - afterBytes)} MB)`);

  if (!APPLY) {
    console.log('\nDry run only. Re-run with --apply to upload optimized copies and update the database.');
    await mongoose.disconnect();
    return;
  }

  if (urlMap.size === 0) {
    console.log('\nNothing to update in the database.');
    await mongoose.disconnect();
    return;
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const runDir = path.join(__dirname, '../../backup', `media-optimization-${timestamp}`);
  fs.mkdirSync(runDir, { recursive: true });
  fs.writeFileSync(path.join(runDir, 'url-map.json'), JSON.stringify(Object.fromEntries(urlMap), null, 2));
  fs.writeFileSync(path.join(runDir, 'results.json'), JSON.stringify(results, null, 2));

  const pending: { name: string; model: Model<any>; updates: { id: unknown; set: Record<string, unknown> }[] }[] = [];

  for (const { name, model } of CONTENT_MODELS) {
    const docs = docsByModel.get(name) || [];
    const backups: any[] = [];
    const updates: { id: unknown; set: Record<string, unknown> }[] = [];

    for (const doc of docs) {
      const set: Record<string, unknown> = {};
      for (const [field, value] of Object.entries(doc)) {
        if (SKIP_FIELDS.has(field)) continue;
        const replaced = replaceUrlsDeep(value, urlMap);
        if (JSON.stringify(replaced) !== JSON.stringify(value)) {
          set[field] = replaced;
        }
      }
      if (Object.keys(set).length > 0) {
        backups.push(doc);
        updates.push({ id: doc._id, set });
      }
    }

    if (backups.length > 0) {
      fs.writeFileSync(path.join(runDir, `${name}.json`), JSON.stringify(backups, null, 2));
    }
    pending.push({ name, model, updates });
  }

  console.log(`\nBackup + URL map saved to ${runDir}`);

  for (const { name, model, updates } of pending) {
    for (const { id, set } of updates) {
      await model.updateOne({ _id: id }, { $set: set }, { timestamps: false });
    }
    console.log(`${name}: ${updates.length} document(s) updated`);
  }

  console.log('\nDone. Original S3 files were left untouched.');
  await mongoose.disconnect();
}

run().catch(async (error) => {
  console.error('Image optimization failed:', error);
  await mongoose.disconnect().catch(() => undefined);
  process.exit(1);
});
