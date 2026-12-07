import { useState } from 'react';

export function usePagination(initialPageSize = 15) {
  const [page, setPage] = useState(1);
  const [pageSize] = useState(initialPageSize);
  const [total, setTotal] = useState(0);

  const resetPage = () => setPage(1);

  return { page, pageSize, total, setPage, setTotal, resetPage };
}
