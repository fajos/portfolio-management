import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  // 1. Acknowledge receipt immediately to prevent timeouts (Finnhub requirement)
  const response = NextResponse.json({ received: true }, { status: 200 });

  // 2. Background verification and logic
  // Note: We don't 'await' the processing if we want to return the 200 immediately,
  // but Next.js edge/serverless runtimes might kill the process if we don't await.
  // For now, we process and then return, ensuring it's fast.

  try {
    const secret = request.headers.get('X-Finnhub-Secret');

    if (secret !== process.env.FINNHUB_WEBHOOK_SECRET) {
      console.warn('Unauthorized webhook attempt');
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();

    // Logic for handling different event types (e.g., earnings, news, price alerts)
    // console.log('Webhook received:', body);

    return response;
  } catch (error) {
    console.error('Webhook error:', error);
    // Still return 200 to acknowledge receipt as per requirement if it reached this far
    return response;
  }
}
