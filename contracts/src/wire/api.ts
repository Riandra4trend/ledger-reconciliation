import type { TChannel, TProvider } from "../keys/provider";

export type TValidationIssueWire = {
	readonly loc: string;
	readonly msg: string;
};

export type TApiErrorBody = {
	readonly error: {
		readonly code: string;
		readonly message: string;
		readonly details: unknown;
		readonly request_id: string;
	};
};

export type TPage<T> = {
	readonly items: ReadonlyArray<T>;
	readonly total: number;
	readonly limit: number;
	readonly offset: number;
};

export type THealth = {
	readonly status: string;
	readonly service: string;
	readonly version: string;
	readonly time: string;
	readonly database: string;
};

export type TTeamMember = {
	readonly id: string;
	readonly name: string;
	readonly role: string;
};

export type TProviderChannelWire = {
	readonly provider: TProvider;
	readonly channel: TChannel;
};

export type TMeta = {
	readonly version: string;
	readonly now: string;
	readonly asOf: string;
	readonly statementFrom: string | null;
	readonly statementTo: string | null;
	readonly company: string;
	readonly team: ReadonlyArray<TTeamMember>;
	readonly providers: ReadonlyArray<TProviderChannelWire>;
};
