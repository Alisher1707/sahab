import { useState } from 'react';

/** Komponent yaratilgan paytdagi sana — har renderda yangi Date yaratilmasligi uchun. */
export function useToday() {
  const [today] = useState(() => new Date());
  return today;
}
