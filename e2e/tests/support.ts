import {
	LINE_STATE,
	REASON_CODE,
	type TReason,
	type TWorkbench,
	type TWorkbenchGroup,
	type TWorkbenchLine,
} from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import type { APIRequestContext, Page } from "@playwright/test";

const SETTLE_MS = 300;
const NO_WINDOW_MATCH = "No suggested e-wallet window match in the seeded data";

export const getJson = async <T>(request: APIRequestContext, path: string): Promise<T> => {
	const response = await request.get(path);
	if (!response.ok()) {
		throw new Error(`${path} answered ${response.status()}`);
	}
	return (await response.json()) as T;
};

export const settle = async (page: Page): Promise<void> => {
	await page.waitForLoadState("networkidle");
	await page.evaluate((): Promise<FontFaceSet> => document.fonts.ready);
	await page.waitForTimeout(SETTLE_MS);
};

const isWindowAdjusted = (group: TWorkbenchGroup): boolean =>
	A.some(group.reasons, (reason: TReason): boolean => reason.code === REASON_CODE.WINDOW_ADJUSTED);

export const windowAdjustedLine = (workbench: TWorkbench): TWorkbenchLine => {
	const adjusted = A.find(workbench.groups, isWindowAdjusted);
	const line = A.find(
		workbench.lines,
		(candidate: TWorkbenchLine): boolean =>
			candidate.groupId === adjusted?.id && candidate.state === LINE_STATE.SUGGESTED,
	);
	if (line === undefined || line === null) {
		throw new Error(NO_WINDOW_MATCH);
	}
	return line;
};
