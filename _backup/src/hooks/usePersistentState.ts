import { useEffect, useState } from "react";
import { readArrayStorage, readStorage, writeStorage } from "../lib/storage";

export function usePersistentState<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => readStorage(key, fallback));

  useEffect(() => {
    writeStorage(key, value);
  }, [key, value]);

  return [value, setValue] as const;
}

export function usePersistentArray<T>(key: string) {
  const [value, setValue] = useState<T[]>(() => readArrayStorage<T>(key));

  useEffect(() => {
    writeStorage(key, value);
  }, [key, value]);

  return [value, setValue] as const;
}
