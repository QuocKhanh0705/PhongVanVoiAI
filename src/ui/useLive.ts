// Đọc dữ liệu IndexedDB và tự cập nhật khi dữ liệu đổi, dùng liveQuery có sẵn trong Dexie.
import { liveQuery } from 'dexie';
import { useEffect, useState, type DependencyList } from 'react';

export function useLive<T>(query: () => Promise<T> | T, deps: DependencyList = []): T | undefined {
  const [value, setValue] = useState<T>();
  useEffect(() => {
    const sub = liveQuery(query).subscribe({
      next: (v) => setValue(v),
      error: (e) => console.error(e),
    });
    return () => sub.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return value;
}
