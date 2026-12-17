import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucketName = process.env.R2_BUCKET_NAME;

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
    return NextResponse.json({ error: 'R2 not configured' }, { status: 503 });
  }

  const { key } = (await req.json()) as { key: string };
  if (!key) return NextResponse.json({ error: 'Missing key' }, { status: 400 });

  const { S3Client, DeleteObjectCommand } = await import('@aws-sdk/client-s3');

  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });

  await client.send(new DeleteObjectCommand({ Bucket: bucketName, Key: key }));

  return NextResponse.json({ ok: true });
}
