import { SESSION_COOKIE_NAME, TEACHER_DEVICE_COOKIE_NAME } from "@/lib/auth";
import { privateJson, verifySameOrigin } from "@/lib/http";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return privateJson({ error: "Invalid request origin." }, { status: 403 });
  }

  const response = privateJson({ success: true });
  const expiredOpts = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  };
  response.cookies.set(SESSION_COOKIE_NAME, "", expiredOpts);
  response.cookies.set(TEACHER_DEVICE_COOKIE_NAME, "", expiredOpts);
  return response;
}
