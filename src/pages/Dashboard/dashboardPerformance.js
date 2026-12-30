export async function refreshDashboardQueries(queries, concurrency = 3) {
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new Error("Invalid refresh concurrency");
  }

  const results = [];

  for (let index = 0; index < queries.length; index += concurrency) {
    const batch = queries.slice(index, index + concurrency);

    const batchResults = await Promise.allSettled(
      batch.map((query) =>
        Promise.resolve().then(() =>
          query.refetch({
            throwOnError: true,
            cancelRefetch: false,
          }),
        ),
      ),
    );

    results.push(...batchResults);
  }

  return results;
}
