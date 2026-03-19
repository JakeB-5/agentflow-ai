import { getDb } from "./db";

interface Project {
  id: string;
  name: string;
  api_key: string;
}

export function validateApiKey(request: Request): Project {
  const apiKey = request.headers.get("X-API-Key");

  if (!apiKey) {
    throw new ApiKeyError("Missing X-API-Key header", 401);
  }

  const db = getDb();
  const project = db
    .prepare("SELECT id, name, api_key FROM projects WHERE api_key = ?")
    .get(apiKey) as Project | undefined;

  if (!project) {
    throw new ApiKeyError("Invalid API key", 401);
  }

  return project;
}

export class ApiKeyError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = "ApiKeyError";
  }
}
