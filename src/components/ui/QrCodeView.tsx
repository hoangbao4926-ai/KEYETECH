import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer } from 'lucide-react';

interface QrCodeViewProps {
  value: string;
  ticketCode: string;
  deviceName?: string;
  size?: number;
  showActions?: boolean;
  onPrinted?: () => void;
}

export function QrCodeView({
  value,
  ticketCode,
  deviceName,
  size = 180,
  showActions = false,
}: QrCodeViewProps) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  function handleDownloadPng() {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `KEYETECH-${ticketCode}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  return (
    <div className="flex flex-col items-center">
      <div className="kt-print-slip flex flex-col items-center rounded-lg border border-slate-200 bg-white p-4">
        <div className="mb-2 hidden w-full items-center justify-between border-b border-slate-200 pb-2 text-xs font-semibold text-slate-900 print:flex">
          <span>KEYETECH</span>
          <span className="font-mono">{ticketCode}</span>
        </div>
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={`Mã QR tra cứu phiếu ${ticketCode}`}
            width={size}
            height={size}
            className="block rounded"
          />
        ) : (
          <div
            style={{ width: size, height: size }}
            className="flex items-center justify-center rounded bg-slate-100 text-xs text-slate-500"
          >
            Đang tạo mã QR...
          </div>
        )}
        <div className="mt-2.5 text-center">
          <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
            {ticketCode}
          </div>
          {deviceName ? (
            <div className="mt-0.5 max-w-[200px] truncate text-xs text-slate-500">{deviceName}</div>
          ) : null}
        </div>
      </div>

      {showActions ? (
        <div className="mt-3 flex w-full gap-2">
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={!dataUrl}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Tải PNG
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            In tem
          </button>
        </div>
      ) : null}
    </div>
  );
}
