// Extracts the API's error message from an axios error
export const getErrorMessage = (error: unknown, fallback = "Something went wrong"): string => {
  const err = error as { response?: { data?: { message?: string } }; message?: string };
  return err?.response?.data?.message || err?.message || fallback;
};

export const shortId = (id: string) => `#${id.slice(-8).toUpperCase()}`;
