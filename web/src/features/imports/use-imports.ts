import type { TProvider } from "@lr/contracts";
import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiPost } from "../../lib/api";
import { API_PATH, QUERY_KEY } from "../../lib/query-keys";
import { useInvalidateLedger } from "../workbench/use-workbench";

export type TStatementUpload = {
	readonly fileName: string;
	readonly content: string;
};

export type TSettlementUpload = TStatementUpload & {
	readonly provider: TProvider;
};

export type TStatementResult = {
	readonly lineCount: number;
	readonly periodStart: string;
	readonly periodEnd: string;
};

export type TSettlementResult = {
	readonly batches: ReadonlyArray<unknown>;
	readonly matching: { readonly matched: number; readonly exceptions: number };
};

export const readFileText = (file: File): Promise<string> => file.text();

const useAfterImport = (): (() => Promise<void>) => {
	const client = useQueryClient();
	const invalidate = useInvalidateLedger();
	return async (): Promise<void> => {
		await client.invalidateQueries({ queryKey: [QUERY_KEY.IMPORTS] });
		await invalidate();
	};
};

export const useImportStatement = (): UseMutationResult<TStatementResult, Error, TStatementUpload> => {
	const after = useAfterImport();
	return useMutation({
		mutationFn: (upload: TStatementUpload): Promise<TStatementResult> =>
			apiPost<TStatementResult>(API_PATH.IMPORT_STATEMENT, upload),
		onSuccess: after,
	});
};

export const useImportSettlement = (): UseMutationResult<TSettlementResult, Error, TSettlementUpload> => {
	const after = useAfterImport();
	return useMutation({
		mutationFn: (upload: TSettlementUpload): Promise<TSettlementResult> =>
			apiPost<TSettlementResult>(API_PATH.IMPORT_SETTLEMENT, upload),
		onSuccess: after,
	});
};
