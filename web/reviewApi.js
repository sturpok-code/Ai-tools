export function createPost(auth, scopes, setCell) {
  return async function post(url, data, user) {
    const token = await auth.acquireTokenSilent({ scopes, account: user });
    const response = await fetch(url, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      credentials: "omit",
      signal: AbortSignal.timeout(660000),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token.accessToken,
      },
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      if (response.status === 400) {
        const { row, column } = (await response.json().catch(() => null)) ?? {};
        setCell({ row, column });
      }
      throw Object.assign(Error(), { status: response.status });
    }
    return response.json();
  };
}
export async function submitReview(post, account, task, source) {
  const result = await post("/review", { task, source }, account);
  if (result.reviewRequired !== true || !Array.isArray(result.items))
    throw Error();
  return result;
}
