const TIMEOUT_MS = 15_000;

// A weak connection can leave a request hanging for minutes. Giving up doesn't
// cancel it: it may still reach the server.
export const withTimeout = async <T>(request: Promise<T>): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error("The server took too long to answer")),
      TIMEOUT_MS,
    );
  });
  try {
    return await Promise.race([request, timeout]);
  } finally {
    clearTimeout(timer);
  }
};
