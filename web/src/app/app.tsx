import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { FC, ReactElement } from "react";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router";
import { AppShell } from "../components/layout/app-shell";
import { ExceptionsPage } from "../features/exceptions/exceptions-page";
import { ImportsPage } from "../features/imports/imports-page";
import { JournalsPage } from "../features/journals/journals-page";
import { PaymentsPage } from "../features/payments/payments-page";
import { ReportsPage } from "../features/reports/reports-page";
import { WorkbenchPage } from "../features/workbench/workbench-page";
import { EApiError } from "../lib/api";
import { WEB_LOG_EVENT, webLogger } from "../lib/logger";
import { ROUTE } from "./routes";

const STALE_MS = 15_000;
const NOT_FOUND = 404;

const queryClient = new QueryClient({
	queryCache: new QueryCache({
		onError: (error: Error): void => {
			webLogger.warn(WEB_LOG_EVENT.QUERY_FAILED, {
				code: error instanceof EApiError ? error.code : error.name,
				request_id: error instanceof EApiError ? error.requestId : null,
			});
		},
	}),
	defaultOptions: {
		queries: {
			staleTime: STALE_MS,
			refetchOnWindowFocus: false,
			retry: (failures: number, error: Error): boolean =>
				failures < 2 && !(error instanceof EApiError && error.status > 0 && error.status < NOT_FOUND + 100),
		},
	},
});

const router = createBrowserRouter([
	{
		path: ROUTE.ROOT,
		element: <AppShell />,
		children: [
			{ index: true, element: <Navigate to={ROUTE.WORKBENCH} replace /> },
			{ path: ROUTE.WORKBENCH, element: <WorkbenchPage /> },
			{ path: ROUTE.EXCEPTIONS, element: <ExceptionsPage /> },
			{ path: ROUTE.JOURNALS, element: <JournalsPage /> },
			{ path: ROUTE.REPORTS, element: <ReportsPage /> },
			{ path: ROUTE.PAYMENTS, element: <PaymentsPage /> },
			{ path: ROUTE.IMPORTS, element: <ImportsPage /> },
			{ path: "*", element: <Navigate to={ROUTE.WORKBENCH} replace /> },
		],
	},
]);

export const App: FC = (): ReactElement => (
	<QueryClientProvider client={queryClient}>
		<RouterProvider router={router} />
	</QueryClientProvider>
);
