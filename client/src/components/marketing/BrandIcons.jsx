/**
 * Ijtimoiy tarmoq belgilari (lucide'da brend ikonkalari yo'q). `currentColor` bilan chiziladi,
 * `brand` berilsa — tarmoqning o'z rangida (prod FacebookLogo kabi).
 */
const svgProps = (size, className) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  'aria-hidden': true,
  className,
});

export function InstagramIcon({ size = 16, className }) {
  return (
    <svg {...svgProps(size, className)} fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function FacebookIcon({ size = 16, className, brand = false }) {
  if (brand) {
    return (
      <svg {...svgProps(size, className)}>
        <circle cx="12" cy="12" r="12" fill="#1877f2" />
        <path
          fill="#fff"
          d="M15.9 24v-9.3h3.1l.5-3.6h-3.6V8.8c0-1 .3-1.8 1.8-1.8h1.9V3.8c-.3 0-1.5-.1-2.8-.1-2.8 0-4.7 1.7-4.7 4.8v2.6H8.9v3.6h3.2V24h3.8z"
        />
      </svg>
    );
  }
  return (
    <svg {...svgProps(size, className)} fill="currentColor">
      <path d="M13.5 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.5-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21h3.1z" />
    </svg>
  );
}

export function TelegramIcon({ size = 16, className }) {
  return (
    <svg {...svgProps(size, className)} fill="currentColor">
      <path d="M21.6 3.4 2.9 10.6c-1.3.5-1.3 1.2-.2 1.6l4.8 1.5 1.8 5.6c.2.6.4.8.9.8.4 0 .6-.2.9-.4l2.2-2.1 4.6 3.4c.8.5 1.4.2 1.6-.8l3-14.2c.3-1.3-.5-1.8-1.3-1.5zM8.7 13.4l9.5-6c.5-.3.9-.1.5.2l-7.9 7.2-.3 3.3-1.8-4.7z" />
    </svg>
  );
}

export function YoutubeIcon({ size = 16, className }) {
  return (
    <svg {...svgProps(size, className)} fill="currentColor">
      <path d="M22.5 7.2a2.8 2.8 0 0 0-2-2C18.8 4.8 12 4.8 12 4.8s-6.8 0-8.5.4a2.8 2.8 0 0 0-2 2C1.1 8.9 1.1 12 1.1 12s0 3.1.4 4.8a2.8 2.8 0 0 0 2 2c1.7.4 8.5.4 8.5.4s6.8 0 8.5-.4a2.8 2.8 0 0 0 2-2c.4-1.7.4-4.8.4-4.8s0-3.1-.4-4.8zM9.8 15.1V8.9l5.7 3.1-5.7 3.1z" />
    </svg>
  );
}
