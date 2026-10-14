import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const HMAC_ALGORITHM = {
	SHA256: "sha256",
	SHA512: "sha512",
} as const;
export type THmacAlgorithm = (typeof HMAC_ALGORITHM)[keyof typeof HMAC_ALGORITHM];

const HEX = "hex";
const BASE64 = "base64";
const UTF8 = "utf8";

export const hmacHex = (algorithm: THmacAlgorithm, secret: string, message: string): string =>
	createHmac(algorithm, secret).update(message, UTF8).digest(HEX);

export const hmacBase64 = (algorithm: THmacAlgorithm, secret: string, message: string): string =>
	createHmac(algorithm, secret).update(message, UTF8).digest(BASE64);

export const sha256HexOf = (message: string): string =>
	createHash(HMAC_ALGORITHM.SHA256).update(message, UTF8).digest(HEX);

export const constantTimeEqual = (expected: string, received: string): boolean => {
	const left = Buffer.from(expected, UTF8);
	const right = Buffer.from(received, UTF8);
	return left.length === right.length && timingSafeEqual(left, right);
};

export const withinTolerance = (signedAt: Date, now: Date, toleranceSeconds: number): boolean =>
	Math.abs(now.getTime() - signedAt.getTime()) <= toleranceSeconds * 1_000;
