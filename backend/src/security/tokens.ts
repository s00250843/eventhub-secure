import { randomUUID } from "crypto";
import { sign, verify, JwtPayload } from "jsonwebtoken";
import { config } from "../config";

const ALGORITHM = "RS256";
const ISSUER = "eventhub-api";
const AUDIENCE = "eventhub-web";
const LIFETIME_SECONDS = 15 * 60;

export interface TokenClaims {
  userId: string;
  role: "organiser" | "attendee" | "admin";
  jti: string;
  exp: number;
}

// Revoked token IDs -> expiry time. Entries are dropped once the token would have expired anyway.
// (In-memory is fine for one server; several servers would share this through Redis or the DB.)
const revoked = new Map<string, number>();

const pruneRevoked = (): void => {
  const now = Math.floor(Date.now() / 1000);
  for (const [jti, exp] of revoked) {
    if (exp < now) revoked.delete(jti);
  }
};

export const issueToken = (userId: string, role: TokenClaims["role"]): string =>
  sign({ userId, role }, config.jwtPrivateKey, {
    algorithm: ALGORITHM,
    expiresIn: LIFETIME_SECONDS,
    issuer: ISSUER,
    audience: AUDIENCE,
    jwtid: randomUUID(),
  });

export const verifyToken = (token: string): TokenClaims => {
  const payload = verify(token, config.jwtPublicKey, {
    algorithms: [ALGORITHM],
    issuer: ISSUER,
    audience: AUDIENCE,
  }) as JwtPayload;

  if (
    typeof payload.userId !== "string" ||
    typeof payload.jti !== "string" ||
    typeof payload.exp !== "number" ||
    !["organiser", "attendee", "admin"].includes(payload.role)
  ) {
    throw new Error("Malformed token");
  }
  if (revoked.has(payload.jti)) {
    throw new Error("Token revoked");
  }
  return payload as unknown as TokenClaims;
};

export const revokeToken = (claims: TokenClaims): void => {
  pruneRevoked();
  revoked.set(claims.jti, claims.exp);
};
