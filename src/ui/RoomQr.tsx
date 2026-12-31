import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** QR-Code zum Beitreten – einfach mit der Handykamera scannen. */
export function RoomQr({ link }: { link: string }) {
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    QRCode.toString(link, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } })
      .then((s) => alive && setSvg(s))
      .catch(console.error);
    return () => {
      alive = false;
    };
  }, [link]);
  if (!svg) return null;
  return (
    <figure className="room-qr">
      <div className="room-qr-img" role="img" aria-label="QR-Code zum Beitreten" dangerouslySetInnerHTML={{ __html: svg }} />
      <figcaption className="muted small">Mit der Handykamera scannen und direkt beitreten</figcaption>
    </figure>
  );
}
