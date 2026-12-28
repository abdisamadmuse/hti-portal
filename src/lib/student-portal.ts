export const localIdLookup =
  import.meta.env.DEV &&
  typeof window !== "undefined" &&
  ["http://localhost:5173", "http://127.0.0.1:5173", "http://[::1]:5173"].includes(
    window.location.origin,
  );
