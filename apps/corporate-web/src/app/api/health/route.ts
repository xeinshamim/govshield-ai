import { NextResponse } from 'next/server';

export function GET() {
  return NextResponse.json(
    {
      status: 'ok',
      service: 'govshield-corporate-web',
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
  );
}
