import { getNeonAuth } from "@/lib/auth/server";

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

/**
 * Delegate Neon Auth endpoints (/api/auth/*) lazily so build-time static analysis
 * does not require live runtime secrets.
 */
export async function GET(request: Request, context: RouteContext): Promise<Response> {
  return getNeonAuth().handler().GET(request, context);
}

export async function POST(request: Request, context: RouteContext): Promise<Response> {
  return getNeonAuth().handler().POST(request, context);
}

export async function PUT(request: Request, context: RouteContext): Promise<Response> {
  return getNeonAuth().handler().PUT(request, context);
}

export async function DELETE(request: Request, context: RouteContext): Promise<Response> {
  return getNeonAuth().handler().DELETE(request, context);
}

export async function PATCH(request: Request, context: RouteContext): Promise<Response> {
  return getNeonAuth().handler().PATCH(request, context);
}
