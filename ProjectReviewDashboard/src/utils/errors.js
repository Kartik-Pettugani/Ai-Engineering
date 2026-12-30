export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export class ProviderError extends Error {
  constructor(message = "Unable to generate draft review right now. Please try again.") {
    super(message);
    this.name = "ProviderError";
  }
}

export function isValidObjectId(value) {
  return typeof value === "string" && /^[0-9a-fA-F]{24}$/.test(value);
}
