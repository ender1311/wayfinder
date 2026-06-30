import { timingSafeEqualStrings } from "@/lib/security/constant-time";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function verifyApiKey(request: Request): void {
  const adminApiKey = process.env.ADMIN_API_KEY;

  if (!adminApiKey) {
    throw new ApiError(500, "Admin API key is not configured");
  }

  const apiKey =
    request.headers.get("X-API-Key") ||
    request.headers.get("Authorization")?.replace("Bearer ", "");

  if (!apiKey || !timingSafeEqualStrings(apiKey, adminApiKey)) {
    throw new ApiError(401, "Invalid or missing API key");
  }
}
