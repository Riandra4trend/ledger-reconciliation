import { BookOpenText, ChartColumn, FileUp, GitCompareArrows, OctagonAlert, Webhook } from "lucide-react";
import type { ComponentType } from "react";
import { ROUTE, type TRoute } from "../../app/routes";
import { NAV_MESSAGE } from "../../messages/common/message";

export type TNavItem = {
	readonly route: TRoute;
	readonly label: string;
	readonly icon: ComponentType<{ size?: number; className?: string; "aria-hidden"?: boolean }>;
	readonly badge?: boolean;
};

export type TNavSection = {
	readonly title: string;
	readonly items: ReadonlyArray<TNavItem>;
};

export const NAV_SECTIONS: ReadonlyArray<TNavSection> = [
	{
		title: NAV_MESSAGE.SECTION_RECONCILE,
		items: [
			{ route: ROUTE.WORKBENCH, label: NAV_MESSAGE.WORKBENCH, icon: GitCompareArrows },
			{ route: ROUTE.EXCEPTIONS, label: NAV_MESSAGE.EXCEPTIONS, icon: OctagonAlert, badge: true },
		],
	},
	{
		title: NAV_MESSAGE.SECTION_LEDGER,
		items: [
			{ route: ROUTE.JOURNALS, label: NAV_MESSAGE.JOURNALS, icon: BookOpenText },
			{ route: ROUTE.REPORTS, label: NAV_MESSAGE.REPORTS, icon: ChartColumn },
		],
	},
	{
		title: NAV_MESSAGE.SECTION_SOURCES,
		items: [
			{ route: ROUTE.PAYMENTS, label: NAV_MESSAGE.PAYMENTS, icon: Webhook },
			{ route: ROUTE.IMPORTS, label: NAV_MESSAGE.IMPORTS, icon: FileUp },
		],
	},
];
