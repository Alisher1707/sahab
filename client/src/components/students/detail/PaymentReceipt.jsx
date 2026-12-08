import { Printer } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useReceipt } from './useReceipt';

/** Kvitansiya oynasi (prod qe): ko'rinish + "Chop etish" */
export function ReceiptModal({ student, payment, onClose }) {
  const { t } = useTranslation('student');
  const { header, rowsOf, print } = useReceipt(student);
  const rows = rowsOf(payment);

  return (
    <Modal open onClose={onClose} labelledBy="receipt-title" className="p-0">
      <div className="flex w-[340px] max-w-[calc(100vw-32px)] flex-col gap-4 p-5">
        <h2 id="receipt-title" className="sr-only">
          {t('paymentsTab.receipt.title')}
        </h2>
        <div className="overflow-hidden rounded-xl">
          <div className="flex flex-col items-center gap-1 px-4 py-2.5">
            {header.logoUrl && (
              <img
                src={header.logoUrl}
                alt={header.orgName}
                className="size-10 rounded-lg object-contain"
              />
            )}
            {header.orgName && (
              <span className="text-center text-[15px] font-semibold">{header.orgName}</span>
            )}
            {header.branchName && (
              <span className="text-center text-xs text-secondary">{header.branchName}</span>
            )}
            {header.optionalText && (
              <span className="text-center text-xs">{header.optionalText}</span>
            )}
          </div>
          <div>
            {rows.map((row) => (
              <div key={row.label} className="flex items-center justify-between px-4 py-1.5">
                <span className="text-[13px] font-semibold text-secondary">{row.label}:</span>
                <span
                  className={
                    row.bold
                      ? 'max-w-[55%] text-end text-[15px] font-semibold'
                      : 'max-w-[55%] text-end text-xs'
                  }
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>
        <Button variant="action" size="l" fullWidth onClick={() => print(payment)}>
          <Printer size={16} />
          {t('paymentsTab.receipt.print')}
        </Button>
      </div>
    </Modal>
  );
}
