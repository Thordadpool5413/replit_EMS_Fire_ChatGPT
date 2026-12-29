export type PublicReadCredentialMode = "same-origin" | "omit";

export function publicReadCredentialMode(isDevelopment: boolean): PublicReadCredentialMode {
  return isDevelopment ? "same-origin" : "omit";
}

export function runtimePublicReadCredentialMode(): PublicReadCredentialMode {
  return publicReadCredentialMode(import.meta.env?.DEV === true);
}
