import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60 * 1000,
        gcTime: 30 * 60 * 1000,
        refetchOnMount: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
        retry: 1,
      },
      mutations: {
        retry: 0,
      },
    },
  });

  queryClient.setQueryDefaults(["exams", "list"], { refetchOnMount: "always" });
  queryClient.setQueryDefaults(["exams", "details"], { refetchOnMount: "always" });

  queryClient.setQueryDefaults(["exams", "sheet"], { refetchOnMount: "always" });
  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreload: "intent",
    defaultPreloadStaleTime: 60 * 1000,
  });

  return router;
};
