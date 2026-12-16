import { handlers } from '@/lib/server';

export async function GET(request, { params }) {
  const { boardId } = await params;
  return handlers.pins(request, boardId);
}
