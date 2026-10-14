import { PROVIDER, type TProvider } from "@lr/contracts";
import { useState } from "react";
import { formatShortDate } from "../../lib/format";
import { IMPORTS_MESSAGE } from "../../messages/imports/message";
import { useImportSettlement, useImportStatement } from "./use-imports";

export type TUploadForm = {
	readonly fileName: string | null;
	readonly setFile: (file: File | null) => void;
	readonly submit: () => void;
	readonly pending: boolean;
	readonly result: string | null;
	readonly error: unknown;
};

export type TSettlementForm = TUploadForm & {
	readonly provider: TProvider;
	readonly setProvider: (provider: TProvider) => void;
};

export const SETTLEMENT_PROVIDERS: ReadonlyArray<TProvider> = [PROVIDER.QRIS, PROVIDER.EWALLET];

export const useStatementForm = (): TUploadForm => {
	const [file, setFile] = useState<File | null>(null);
	const mutation = useImportStatement();
	return {
		fileName: file?.name ?? null,
		setFile: (next: File | null): void => {
			mutation.reset();
			setFile(next);
		},
		submit: (): void => {
			if (file !== null) {
				void file.text().then((content: string): void => mutation.mutate({ fileName: file.name, content }));
			}
		},
		pending: mutation.isPending,
		result:
			mutation.data === undefined
				? null
				: IMPORTS_MESSAGE.STATEMENT_DONE(
						mutation.data.lineCount,
						formatShortDate(mutation.data.periodStart),
						formatShortDate(mutation.data.periodEnd),
					),
		error: mutation.error,
	};
};

export const useSettlementForm = (): TSettlementForm => {
	const [file, setFile] = useState<File | null>(null);
	const [provider, setProvider] = useState<TProvider>(PROVIDER.QRIS);
	const mutation = useImportSettlement();
	return {
		fileName: file?.name ?? null,
		setFile: (next: File | null): void => {
			mutation.reset();
			setFile(next);
		},
		provider,
		setProvider,
		submit: (): void => {
			if (file !== null) {
				void file
					.text()
					.then((content: string): void => mutation.mutate({ fileName: file.name, content, provider }));
			}
		},
		pending: mutation.isPending,
		result:
			mutation.data === undefined
				? null
				: IMPORTS_MESSAGE.SETTLEMENT_DONE(
						mutation.data.batches.length,
						mutation.data.matching.matched,
						mutation.data.matching.exceptions,
					),
		error: mutation.error,
	};
};
