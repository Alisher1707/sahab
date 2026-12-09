import { useCallback, useRef, useState } from 'react';

/**
 * Prod modal himoyasi (`modalGuard`): oynada biror maydonga yozilgan bo'lsa (input/change),
 * X, Escape yoki fonga bosib yopishdan oldin "Saqlanmagan o'zgarishlar" so'raladi.
 * `dirty` berilsa — yozilganlik o'rniga shu qiymat ishlatiladi. Dialog: `CloseGuardDialog`.
 */
export function useCloseGuard(onClose, dirty) {
  const touched = useRef(false);
  const askingRef = useRef(false);
  const [asking, setAsking] = useState(false);

  const markDirty = useCallback(() => {
    touched.current = true;
  }, []);

  const ask = (value) => {
    askingRef.current = value;
    setAsking(value);
  };

  const requestClose = useCallback(() => {
    if (askingRef.current) return;
    if (!(dirty ?? touched.current)) {
      onClose();
      return;
    }
    askingRef.current = true;
    setAsking(true);
  }, [dirty, onClose]);

  return {
    requestClose,
    /** Oyna ichidagi o'rab turuvchi elementga: yozish boshlanganini belgilaydi */
    trackProps: { onInputCapture: markDirty, onChangeCapture: markDirty },
    dialogProps: {
      open: asking,
      onConfirm: () => {
        ask(false);
        onClose();
      },
      onClose: () => ask(false),
    },
  };
}
