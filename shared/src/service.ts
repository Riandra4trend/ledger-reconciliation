export const SERVICE = {
	API: "api",
	SIMULATOR: "simulator",
	TEST: "test",
} as const;
export type TService = (typeof SERVICE)[keyof typeof SERVICE];

export const RUNTIME_ENV = {
	DEVELOPMENT: "development",
	PRODUCTION: "production",
	TEST: "test",
} as const;
export type TRuntimeEnv = (typeof RUNTIME_ENV)[keyof typeof RUNTIME_ENV];
